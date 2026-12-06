-- =====================================================================
-- FINANCE INSIGHTS — Content agent (writes issues, plans the calendar,
-- suggests improvements, asks you when unsure)
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Needs supabase/schema.sql and agents/client-finder/schema.sql first (reuses the agent key).
-- Safe to run again.
-- =====================================================================

-- 1. Approvals, suggestions and questions -------------------------------
create table if not exists public.content_recs (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('new_post','edit_post','plan_change','style','question')),
  post_id     uuid references public.posts(id) on delete cascade,
  title       text not null,
  rationale   text,                  -- why the agent suggests it
  proposal    jsonb not null default '{}'::jsonb,
  -- new_post:  {}                               (the draft itself is the post)
  -- edit_post: {title?, excerpt?, content?, tags?, category?}  replaces those fields
  -- plan_change: {issue?, title?, excerpt?, category?, publish_at?}  for a planned draft
  -- style:     {rule: "..."}                    a standing writing rule
  -- question:  {question: "...", options?: [...]}
  status      text not null default 'pending'
              check (status in ('pending','approved','applied','changes_requested','rejected','answered')),
  admin_note  text,                  -- your feedback or answer
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);
create index if not exists content_recs_status_idx on public.content_recs (status, created_at desc);

alter table public.content_recs enable row level security;
drop policy if exists "admin manages content_recs" on public.content_recs;
create policy "admin manages content_recs" on public.content_recs for all
  using (public.is_admin()) with check (public.is_admin());

-- 2. What the content agent reads ----------------------------------------
create or replace function public.content_context()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.agent_ok() then raise exception 'invalid agent key' using errcode = '28000'; end if;
  return jsonb_build_object(
    'now', now(),
    'profile', (select data from public.agent_profile where id = 1),
    'settings', (select data from public.settings where id = 1),
    'published', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'issue', issue, 'title', title, 'slug', slug, 'excerpt', excerpt, 'category', category,
        'tags', tags, 'publish_at', publish_at, 'views', views, 'words', array_length(regexp_split_to_array(trim(content), '\s+'), 1),
        'content', content) order by issue desc nulls last)
        from public.posts where status = 'published' or (status = 'scheduled' and publish_at <= now())), '[]'),
    'scheduled', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'issue', issue, 'title', title, 'category', category, 'publish_at', publish_at) order by publish_at)
        from public.posts where status = 'scheduled' and publish_at > now()), '[]'),
    'drafts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'issue', issue, 'title', title, 'excerpt', excerpt, 'category', category, 'tags', tags,
        'publish_at', publish_at, 'words', coalesce(array_length(regexp_split_to_array(nullif(trim(content),''), '\s+'), 1), 0),
        'content', content, 'updated_at', updated_at) order by publish_at nulls last)
        from public.posts where status = 'draft'), '[]'),
    'recs', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'kind', kind, 'post_id', post_id, 'title', title, 'proposal', proposal,
        'status', status, 'admin_note', admin_note, 'created_at', created_at) order by created_at desc)
        from (select * from public.content_recs
              where status in ('pending','changes_requested','answered','approved')
                 or (kind = 'style' and status = 'applied')
                 or created_at > now() - interval '60 days') r), '[]'),
    'market_signals', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'why_it_matters', why_it_matters, 'content_idea', content_idea, 'url', url))
        from (select * from public.market_signals order by created_at desc limit 15) s), '[]')
  );
end $$;
grant execute on function public.content_context() to anon, authenticated;

-- 3. What the content agent writes ---------------------------------------
-- payload = {
--   summary,
--   drafts: [{id?, issue, title, excerpt, content, category, tags[], publish_at, ready_for_review:bool, note}],
--           id given  → updates that post ONLY while it is still a draft
--           no id     → creates a new draft (planned issue)
--           ready_for_review → also opens a 'new_post' approval for it
--   recs:   [{kind, post_id?, title, rationale, proposal}],
--   resolve:[{id, status:'applied'}]   → marks approved/answered items as done
-- }
-- The agent can never schedule, publish or change a published issue. You do that by approving.
create or replace function public.content_ingest(payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb; r jsonb; pid uuid; nd int := 0; nu int := 0; nr int := 0; c int; base text; sl text;
begin
  if not public.agent_ok() then raise exception 'invalid agent key' using errcode = '28000'; end if;

  for d in select * from jsonb_array_elements(coalesce(payload->'drafts','[]')) loop
    pid := nullif(d->>'id','')::uuid;
    if pid is not null then
      update public.posts set
        issue = coalesce((d->>'issue')::int, issue), title = coalesce(d->>'title', title),
        excerpt = coalesce(d->>'excerpt', excerpt), content = coalesce(d->>'content', content),
        category = coalesce(d->>'category', category),
        tags = coalesce((select array_agg(x) from jsonb_array_elements_text(d->'tags') x), tags),
        publish_at = coalesce((d->>'publish_at')::timestamptz, publish_at), updated_at = now()
      where id = pid and status = 'draft';
      get diagnostics c = row_count; nu := nu + c;
      if c = 0 then pid := null; end if;
    else
      base := trim(both '-' from left(regexp_replace(lower(coalesce(d->>'title','post')), '[^a-z0-9]+', '-', 'g'), 70));
      sl := base; c := 1;
      while exists (select 1 from public.posts where slug = sl) loop c := c + 1; sl := base || '-' || c; end loop;
      insert into public.posts (slug, issue, title, excerpt, content, category, tags, status, publish_at)
      values (sl, (d->>'issue')::int, coalesce(d->>'title','Untitled'), coalesce(d->>'excerpt',''), coalesce(d->>'content',''),
              coalesce(d->>'category','Finance'),
              coalesce((select array_agg(x) from jsonb_array_elements_text(d->'tags') x), '{}'),
              'draft', (d->>'publish_at')::timestamptz)
      returning id into pid;
      nd := nd + 1;
    end if;
    if pid is not null and coalesce((d->>'ready_for_review')::boolean, false) then
      update public.content_recs set status = 'applied', decided_at = now()
        where post_id = pid and kind = 'new_post' and status in ('pending','changes_requested');
      insert into public.content_recs (kind, post_id, title, rationale)
      values ('new_post', pid, 'Ready to review: ' || coalesce(d->>'title', (select title from public.posts where id = pid), ''), d->>'note');
      nr := nr + 1;
    end if;
    pid := null;
  end loop;

  for r in select * from jsonb_array_elements(coalesce(payload->'recs','[]')) loop
    if r->>'kind' not in ('edit_post','plan_change','style','question') then continue; end if;
    insert into public.content_recs (kind, post_id, title, rationale, proposal)
    values (r->>'kind', nullif(r->>'post_id','')::uuid, coalesce(r->>'title','Suggestion'), r->>'rationale', coalesce(r->'proposal','{}'));
    nr := nr + 1;
  end loop;

  for r in select * from jsonb_array_elements(coalesce(payload->'resolve','[]')) loop
    update public.content_recs set status = 'applied', decided_at = coalesce(decided_at, now())
      where id = (r->>'id')::uuid and status in ('approved','answered','changes_requested');
  end loop;

  insert into public.activity (icon, message)
  values ('✍', 'Content agent: ' || left(coalesce(payload->>'summary','run finished'), 300));
  return jsonb_build_object('drafts_created', nd, 'drafts_updated', nu, 'items_for_you', nr);
end $$;
grant execute on function public.content_ingest(jsonb) to anon, authenticated;

-- 4. Content strategy defaults (edit in Dashboard → Content agent) -------
update public.agent_profile set data = data || '{
  "content_pillars": "1. Finance careers: skills, ACCA and qualifications, first roles, promotions, telling your career story.\n2. Finance and AI: how AI changes each finance role, what if AI did every finance job, how humans and AI should work together, controls and trust, practical workflows.\n3. Finance itself: close, FP&A, budgeting, forecasting, cash, working capital, controls, reporting, and the changes happening in the profession.\n4. Business owners and entrepreneurs: running the business by the numbers, cash, pricing, margins, growth, hiring, financing, decisions.",
  "content_audience": "Finance professionals (analysts to CFOs) who want to grow and stay relevant as AI arrives; business owners and entrepreneurs who want to run their business with clear numbers.",
  "content_voice": "A senior finance partner talking to a smart peer: warm, direct, practical, slightly contrarian. Story first, then the framework, then what to do Monday morning. Short paragraphs. No jargon without a plain explanation. No hype about AI, no fear-mongering either.",
  "content_cadence": "One issue every week on the issue day in Settings. Keep at least 8 weeks planned and the next 2 issues fully written.",
  "content_length": "900-1300 words",
  "content_never": "Never invent personal stories, clients, numbers or quotes for Mohamed. Never name employers. No financial, legal or tax advice for a specific situation."
}'::jsonb
where id = 1 and not (data ? 'content_pillars');
