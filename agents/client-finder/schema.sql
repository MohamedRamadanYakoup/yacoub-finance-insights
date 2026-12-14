-- =====================================================================
-- FINANCE INSIGHTS — Client Finder (prospects, outreach drafts, market pulse)
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Safe to run again: it only adds what is missing.
-- Needs schema.sql first (uses public.is_admin()).
-- =====================================================================

-- 1. Tables ------------------------------------------------------------
create table if not exists public.prospects (
  id              uuid primary key default gen_random_uuid(),
  dedupe_key      text not null unique,          -- website domain, or company|city
  company         text not null,
  segment         text not null default 'car_dealership',
  website         text,
  city            text,
  region          text,                          -- state / province
  country         text default 'US',
  size_hint       text,                          -- e.g. "3 rooftops, ~120 staff"
  contact_name    text,
  contact_role    text,
  email           text,                          -- only publicly listed addresses
  linkedin_url    text,
  phone           text,
  signal          text,                          -- the "why now"
  signal_url      text,
  fit_score       int  check (fit_score between 0 and 100),
  fit_reasons     text,
  recommended_plan text,
  status          text not null default 'new'
                  check (status in ('new','contacted','replied','call_booked','won','lost','skipped')),
  notes           text default '',
  source          text default 'agent',
  last_contact_at timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists prospects_status_idx on public.prospects (status, fit_score desc);

create table if not exists public.outreach (
  id          uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.prospects(id) on delete cascade,
  channel     text not null check (channel in ('email','linkedin_connect','linkedin_message')),
  step        int  not null default 1,           -- 1 = first touch, 2 = follow-up, 3 = last note
  subject     text,
  body        text not null,
  status      text not null default 'draft' check (status in ('draft','sent','skipped')),
  due_at      timestamptz not null default now(),
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (prospect_id, channel, step)
);
create index if not exists outreach_due_idx on public.outreach (status, due_at);

create table if not exists public.market_signals (
  id             uuid primary key default gen_random_uuid(),
  dedupe_key     text not null unique,           -- usually the source URL
  title          text not null,
  summary        text,
  why_it_matters text,                           -- for your clients / prospects
  content_idea   text,                           -- newsletter / LinkedIn angle
  category       text default 'industry',        -- industry | tax | quickbooks | economy | lending | competitor
  relevance      int default 50,
  url            text,
  published_on   date,
  created_at     timestamptz not null default now()
);

-- 1b. Upgrades (safe to run again) -------------------------------------
-- Qualification: the agent proves each lead is a client you can serve well
-- and that it has a real problem today. If the problem is not proven yet,
-- qualification = 'unconfirmed' and the first email is a short discovery note.
alter table public.prospects add column if not exists qualification    text default 'confirmed';
alter table public.prospects add column if not exists problem          text;   -- the problem in one sentence
alter table public.prospects add column if not exists problem_evidence text;   -- what proves it (with link)
alter table public.prospects add column if not exists found_via        text;   -- where the lead came from (indeed, google_maps, news, ...)
alter table public.prospects drop constraint if exists prospects_qualification_check;
alter table public.prospects add constraint prospects_qualification_check
  check (qualification in ('confirmed','unconfirmed'));

-- Approval flow: draft → approved (you) → sent (by the send-approved-email
-- function, from your Outlook mailbox) or failed (error saved, you can retry).
alter table public.outreach add column if not exists kind        text default 'pitch';  -- pitch | discovery | followup
alter table public.outreach add column if not exists approved_at timestamptz;
alter table public.outreach add column if not exists error       text;
alter table public.outreach drop constraint if exists outreach_status_check;
alter table public.outreach add constraint outreach_status_check
  check (status in ('draft','approved','sent','skipped','failed'));

create table if not exists public.agent_profile (
  id   int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.agent_profile (id) values (1) on conflict (id) do nothing;

create table if not exists public.agent_runs (
  id               bigserial primary key,
  at               timestamptz not null default now(),
  summary          text,
  prospects_added  int default 0,
  drafts_added     int default 0,
  signals_added    int default 0
);

create table if not exists public.agent_keys (
  key_hash   text primary key,
  created_at timestamptz not null default now()
);

-- 2. Row Level Security: everything is admin-only ----------------------
alter table public.prospects      enable row level security;
alter table public.outreach       enable row level security;
alter table public.market_signals enable row level security;
alter table public.agent_profile  enable row level security;
alter table public.agent_runs     enable row level security;
alter table public.agent_keys     enable row level security;   -- no policy: nobody reads it through the API

do $$ declare t text; begin
  foreach t in array array['prospects','outreach','market_signals','agent_profile','agent_runs'] loop
    execute format('drop policy if exists "admin manages %1$s" on public.%1$s', t);
    execute format('create policy "admin manages %1$s" on public.%1$s for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- 3. Agent key ---------------------------------------------------------
-- Run   select public.agent_new_key();   once. It shows the key ONE time.
-- Save it as the agent's credential (header x-agent-key). Running it again
-- replaces the old key.
create or replace function public.agent_new_key()
returns text language plpgsql security definer set search_path = public as $$
declare k text := 'fia_' || replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
begin
  delete from public.agent_keys where true;
  insert into public.agent_keys (key_hash) values (encode(sha256(convert_to(k,'UTF8')),'hex'));
  return k;
end $$;
revoke execute on function public.agent_new_key() from public, anon, authenticated;

create or replace function public.agent_ok()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.agent_keys
    where key_hash = encode(sha256(convert_to(coalesce(
      current_setting('request.headers', true)::json ->> 'x-agent-key', ''),'UTF8')),'hex'));
$$;
revoke execute on function public.agent_ok() from public, anon, authenticated;

-- 4. What the agent reads before each run ------------------------------
create or replace function public.agent_context()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.agent_ok() then raise exception 'invalid agent key' using errcode = '28000'; end if;
  return jsonb_build_object(
    'now', now(),
    'profile', (select data from public.agent_profile where id = 1),
    'known_prospects', coalesce((select jsonb_agg(dedupe_key) from public.prospects), '[]'),
    'pipeline', coalesce((select jsonb_object_agg(status, n) from
        (select status, count(*) n from public.prospects group by status) s), '{}'),
    -- feedback loop: which signals and plans got replies
    'what_worked', coalesce((select jsonb_agg(jsonb_build_object(
        'company', company, 'signal', signal, 'plan', recommended_plan, 'status', status))
        from public.prospects where status in ('replied','call_booked','won')), '[]'),
    'what_failed', coalesce((select jsonb_agg(jsonb_build_object(
        'company', company, 'signal', signal, 'notes', notes))
        from (select * from public.prospects where status in ('lost','skipped')
              order by updated_at desc limit 30) l), '[]'),
    -- contacted, no reply yet, ready for the next step
    'needs_followup', coalesce((select jsonb_agg(jsonb_build_object(
        'prospect_id', p.id, 'company', p.company, 'contact_name', p.contact_name,
        'signal', p.signal, 'qualification', p.qualification, 'problem', p.problem, 'last_contact_at', p.last_contact_at,
        'sent', (select jsonb_agg(jsonb_build_object('channel',o.channel,'step',o.step,'subject',o.subject,'body',o.body) order by o.step)
                 from public.outreach o where o.prospect_id = p.id and o.status = 'sent')))
        from public.prospects p
        where p.status = 'contacted'
          -- step 2 goes 4 days after the first touch; step 3 waits 6 more days after step 2
          and p.last_contact_at < now() - case when (select coalesce(max(step),0) from public.outreach o
                where o.prospect_id = p.id and o.status='sent') >= 2 then interval '6 days' else interval '4 days' end
          and not exists (select 1 from public.outreach o where o.prospect_id = p.id and o.status in ('draft','approved','failed'))
          and (select coalesce(max(step),0) from public.outreach o where o.prospect_id = p.id and o.status='sent') < 3), '[]'),
    -- added by you by hand (or left without drafts): research them and write the first touch
    'needs_research', coalesce((select jsonb_agg(jsonb_build_object(
        'prospect_id', p.id, 'company', p.company, 'website', p.website, 'city', p.city, 'region', p.region,
        'contact_name', p.contact_name, 'email', p.email, 'linkedin_url', p.linkedin_url, 'notes', p.notes))
        from public.prospects p
        where p.status = 'new' and not exists (select 1 from public.outreach o where o.prospect_id = p.id)), '[]'),
    'recent_signals', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'url', url, 'category', category))
        from (select * from public.market_signals order by created_at desc limit 40) s), '[]'),
    'last_runs', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'summary', summary))
        from (select * from public.agent_runs order by at desc limit 5) r), '[]')
  );
end $$;
grant execute on function public.agent_context() to anon, authenticated;

-- 5. What the agent writes after each run ------------------------------
-- payload = { summary, prospects:[{...prospect fields, outreach:[{channel,step,subject,body,due_at}]}],
--             research:[{prospect_id, ...prospect fields, outreach:[...]}],   (fills in needs_research)
--             followups:[{prospect_id, channel, step, subject, body, due_at}], signals:[{...}] }
create or replace function public.agent_ingest(payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p jsonb; o jsonb; s jsonb; pid uuid; np int := 0; nd int := 0; ns int := 0; c int;
begin
  if not public.agent_ok() then raise exception 'invalid agent key' using errcode = '28000'; end if;

  for p in select * from jsonb_array_elements(coalesce(payload->'prospects','[]')) loop
    insert into public.prospects (dedupe_key, company, segment, website, city, region, country, size_hint,
      contact_name, contact_role, email, linkedin_url, phone, signal, signal_url, fit_score, fit_reasons,
      recommended_plan, source, qualification, problem, problem_evidence, found_via)
    values (lower(trim(p->>'dedupe_key')), p->>'company', coalesce(p->>'segment','car_dealership'), p->>'website',
      p->>'city', p->>'region', coalesce(p->>'country','US'), p->>'size_hint', p->>'contact_name', p->>'contact_role',
      p->>'email', p->>'linkedin_url', p->>'phone', p->>'signal', p->>'signal_url',
      least(100, greatest(0, coalesce((p->>'fit_score')::int, 50))), p->>'fit_reasons', p->>'recommended_plan', 'agent',
      case when p->>'qualification' = 'unconfirmed' then 'unconfirmed' else 'confirmed' end,
      p->>'problem', p->>'problem_evidence', p->>'found_via')
    on conflict (dedupe_key) do nothing
    returning id into pid;
    if pid is null then continue; end if;           -- already known: never overwrite your work
    np := np + 1;
    for o in select * from jsonb_array_elements(coalesce(p->'outreach','[]')) loop
      insert into public.outreach (prospect_id, channel, step, subject, body, due_at, kind)
      values (pid, o->>'channel', coalesce((o->>'step')::int,1), o->>'subject', o->>'body',
              coalesce((o->>'due_at')::timestamptz, now()), coalesce(o->>'kind','pitch'))
      on conflict do nothing;
      get diagnostics c = row_count; nd := nd + c;
    end loop;
    pid := null;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'research','[]')) loop
    pid := (p->>'prospect_id')::uuid;
    update public.prospects set
      website = coalesce(website, p->>'website'), city = coalesce(city, p->>'city'), region = coalesce(region, p->>'region'),
      size_hint = coalesce(size_hint, p->>'size_hint'), contact_name = coalesce(contact_name, p->>'contact_name'),
      contact_role = coalesce(contact_role, p->>'contact_role'), email = coalesce(email, p->>'email'),
      linkedin_url = coalesce(linkedin_url, p->>'linkedin_url'), phone = coalesce(phone, p->>'phone'),
      signal = coalesce(p->>'signal', signal), signal_url = coalesce(p->>'signal_url', signal_url),
      fit_score = least(100, greatest(0, coalesce((p->>'fit_score')::int, fit_score, 50))),
      fit_reasons = coalesce(p->>'fit_reasons', fit_reasons), recommended_plan = coalesce(p->>'recommended_plan', recommended_plan),
      qualification = case when p->>'qualification' = 'unconfirmed' then 'unconfirmed' else 'confirmed' end,
      problem = coalesce(p->>'problem', problem), problem_evidence = coalesce(p->>'problem_evidence', problem_evidence),
      found_via = coalesce(found_via, p->>'found_via'),
      updated_at = now()
    where id = pid and status = 'new' and not exists (select 1 from public.outreach x where x.prospect_id = pid);
    if found then
      for o in select * from jsonb_array_elements(coalesce(p->'outreach','[]')) loop
        insert into public.outreach (prospect_id, channel, step, subject, body, due_at, kind)
        values (pid, o->>'channel', coalesce((o->>'step')::int,1), o->>'subject', o->>'body', coalesce((o->>'due_at')::timestamptz, now()),
                coalesce(o->>'kind','pitch'))
        on conflict do nothing;
        get diagnostics c = row_count; nd := nd + c;
      end loop;
    end if;
    pid := null;
  end loop;

  for o in select * from jsonb_array_elements(coalesce(payload->'followups','[]')) loop
    insert into public.outreach (prospect_id, channel, step, subject, body, due_at, kind)
    select (o->>'prospect_id')::uuid, o->>'channel', (o->>'step')::int, o->>'subject', o->>'body',
           coalesce((o->>'due_at')::timestamptz, now()), coalesce(o->>'kind','followup')
    where exists (select 1 from public.prospects where id = (o->>'prospect_id')::uuid and status = 'contacted')
    on conflict do nothing;
    get diagnostics c = row_count; nd := nd + c;
  end loop;

  for s in select * from jsonb_array_elements(coalesce(payload->'signals','[]')) loop
    insert into public.market_signals (dedupe_key, title, summary, why_it_matters, content_idea, category, relevance, url, published_on)
    values (lower(coalesce(s->>'dedupe_key', s->>'url', s->>'title')), s->>'title', s->>'summary', s->>'why_it_matters',
      s->>'content_idea', coalesce(s->>'category','industry'), coalesce((s->>'relevance')::int,50), s->>'url',
      nullif(s->>'published_on','')::date)
    on conflict (dedupe_key) do nothing;
    get diagnostics c = row_count; ns := ns + c;
  end loop;

  insert into public.agent_runs (summary, prospects_added, drafts_added, signals_added)
  values (payload->>'summary', np, nd, ns);
  return jsonb_build_object('prospects_added', np, 'drafts_added', nd, 'signals_added', ns);
end $$;
grant execute on function public.agent_ingest(jsonb) to anon, authenticated;

-- 6. Starting profile (edit it later in Dashboard → Business profile) ---
update public.agent_profile set data = '{
  "name": "Mohamed Yacoub",
  "brand": "Finance Insights",
  "title": "Business Partner CFO",
  "email": "yacoub@mohamedyacoub.com",
  "website": "https://mohamedyacoub.com",
  "booking_link": "https://mohamedyacoub.com/contact/",
  "linkedin": "https://www.linkedin.com/in/mohamedryacoub/",
  "mailing_address": "",
  "offer": "QuickBooks Online bookkeeping, monthly close, financial reporting, 13-week cash forecasting and Business Partner CFO support for growing SMEs.",
  "entry_offer": "Free Financial Health Check: a 30-minute call, a read-only review of the books and a written summary with what to fix first.",
  "plans": "Core Books $900/mo (up to 150 transactions, owner-run). Control $1,600/mo (up to 400 transactions, monthly insights report, 13-week cash forecast). Finance Partner $3,200/mo (up to 1,000 transactions, annual budget, scenarios, lender and investor packs). 8% off paid annually. $500 setup fee. Fixed-price clean-up if needed.",
  "proof": "For US car dealership clients: about 40,000 entries reconciled, about $10M recovered, monthly close cut from 10 days to 3, 5x stronger cash flow.",
  "quote": "\"Thanks for saving my money.\" — Car dealership client, United States",
  "background": "FP&A and financial reporting: budgeting, forecasting, cash flow planning, month-end and year-end close, reconciliations, audit support, Power BI dashboards, automation, finance system migrations.",
  "regions": "North America first (US car dealerships). Also Europe and the Middle East.",
  "icp": "Independent and small-group US car dealerships (1-10 rooftops), owner or GM-led, using or able to use QuickBooks Online, with signs of finance strain: hiring an office manager, accountant or controller; new rooftop or acquisition; new ownership; floor plan or cash pressure; late or messy books.",
  "avoid": "Large public dealer groups (AutoNation, Lithia, Penske, Group 1, Sonic, Asbury). Anyone marked lost or skipped. Personal emails that are not publicly listed.",
  "tone": "Professional, warm and friendly, peer-to-peer. Short sentences. No hype, no jargon, no fake familiarity. One clear ask.",
  "quality": "",
  "signature": "Mohamed Yacoub\nBusiness Partner CFO · Finance Insights\nmohamedyacoub.com",
  "daily_target": 5,
  "mail_client": "outlook"
}'::jsonb, updated_at = now()
where id = 1 and data = '{}'::jsonb;
