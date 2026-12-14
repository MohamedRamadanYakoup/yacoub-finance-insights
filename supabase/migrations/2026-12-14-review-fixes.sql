-- Fixes from the 2026-12-12 team review (Base, Amin, Suhail, Mimar).
-- Safe to run more than once. Run after agents/client-finder/schema.sql and the
-- two 2026-12-08 migrations.
--
--   1. create_followup_drafts: only for leads still 'contacted'; a duplicate step
--      no longer aborts the whole batch.
--   2. submit_enquiry / subscribe: length caps and a simple rate limit.
--   3. unsubscribe(token): newsletter opt-out; purge of stale unconfirmed signups.
--   4. record_replies: skips messages without an id; keeps the newest notes.
--   5. Links written by agents must be http(s) (blocks javascript: URLs).
--   6. Live agent profile: old plan names replaced, only if still the old seed.

-- 1. Follow-up drafts -------------------------------------------------------
create or replace function public.create_followup_drafts(p_key text, p_rows jsonb)
returns int language plpgsql security definer set search_path to 'public' as $$
declare expected text; r jsonb; n int := 0; hit int;
begin
  select key_hash into expected from public.reply_watch_secret where id=1;
  if expected is null or encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') <> expected then
    raise exception 'unauthorized' using errcode='28000';
  end if;
  for r in select * from jsonb_array_elements(coalesce(p_rows,'[]')) loop
    if coalesce(r->>'body','') = '' or r->>'prospect_id' is null then continue; end if;
    -- a reply (including "no") moves the lead out of 'contacted': never draft past it
    if not exists (select 1 from public.prospects p where p.id=(r->>'prospect_id')::uuid
                   and p.status='contacted') then continue; end if;
    if exists (select 1 from public.outreach o where o.prospect_id=(r->>'prospect_id')::uuid
               and o.step >= 2 and o.status in ('draft','approved','sent')) then continue; end if;
    insert into public.outreach (prospect_id, channel, step, subject, body, status, kind, due_at)
    values ((r->>'prospect_id')::uuid, coalesce(r->>'channel','email'), 2, nullif(r->>'subject',''),
            r->>'body', 'draft', 'discovery', now())
    on conflict do nothing;
    get diagnostics hit = row_count; n := n + hit;
  end loop;
  return n;
end $$;
grant execute on function public.create_followup_drafts(text, jsonb) to anon, authenticated;

-- 2. Public forms: caps and rate limits -------------------------------------
create or replace function public.subscribe(p_email text, p_source text default 'site')
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(trim(coalesce(p_email,'')));
begin
  if length(e) > 254 or e !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
    return jsonb_build_object('ok', false, 'error', 'That email address does not look right.');
  end if;
  if (select count(*) from public.subscribers where created_at > now() - interval '1 hour') >= 100 then
    return jsonb_build_object('ok', false, 'error', 'Too many signups right now. Please try again later.');
  end if;
  insert into public.subscribers (email, source, token)
  values (e, left(coalesce(nullif(p_source,''),'site'), 40), replace(gen_random_uuid()::text,'-',''))
  on conflict (email) do nothing;
  return jsonb_build_object('ok', true, 'status', 'pending');
end $$;

create or replace function public.submit_enquiry(p_name text, p_email text, p_message text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(trim(coalesce(p_email,'')));
begin
  if length(e) > 254 or e !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
    return jsonb_build_object('ok', false, 'error', 'Please check the email address.');
  end if;
  if length(trim(coalesce(p_message,''))) < 10 then
    return jsonb_build_object('ok', false, 'error', 'A sentence or two is enough.');
  end if;
  -- 3 per sender and 30 overall per hour: enough for people, too few for a flood
  if (select count(*) from public.enquiries where email = e and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.enquiries where created_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'Thanks, we already have your message. Please try again later.');
  end if;
  insert into public.enquiries (name, email, message)
  values (left(trim(coalesce(p_name,'')), 200), e, left(trim(p_message), 4000));
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.subscribe(text, text) to anon, authenticated;
grant execute on function public.submit_enquiry(text, text, text) to anon, authenticated;

-- 3. Unsubscribe and retention ----------------------------------------------
-- Deletes the row: nothing is kept about someone who opted out.
create or replace function public.unsubscribe(p_token text)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare hit int;
begin
  if coalesce(p_token,'') = '' then return false; end if;
  delete from public.subscribers where token = p_token;
  get diagnostics hit = row_count;
  return hit > 0;
end $$;
grant execute on function public.unsubscribe(text) to anon, authenticated;

-- Unconfirmed signups older than 30 days are never going to confirm.
-- Retention for prospects, replies and enquiries is a business decision: not set here.
create or replace function public.purge_stale_subscribers()
returns int language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  delete from public.subscribers
   where confirmed_at is null and created_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.purge_stale_subscribers() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'purge-stale-subscribers';
    perform cron.schedule('purge-stale-subscribers', '17 3 * * *', 'select public.purge_stale_subscribers()');
  end if;
end $$;

-- 4. Reply watcher ----------------------------------------------------------
create or replace function public.record_replies(p_key text, p_messages jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  m jsonb;
  p record;
  before_status text;
  expected text;
  inserted int;
  out_rows jsonb := '[]';
begin
  select key_hash into expected from public.reply_watch_secret where id = 1;
  if expected is null
     or encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex') <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  for m in select * from jsonb_array_elements(coalesce(p_messages, '[]')) loop
    if coalesce(m->>'graph_id', '') = '' then continue; end if;   -- no id: cannot dedupe, skip

    -- match strictly on the sender address; no fuzzy matching on purpose
    select id, company, contact_name, status into p
      from public.prospects
     where lower(trim(coalesce(email, ''))) = lower(trim(coalesce(m->>'from_email', '')))
       and coalesce(m->>'from_email', '') <> ''
     limit 1;

    if p.id is null then continue; end if;

    insert into public.reply_events
      (graph_id, prospect_id, from_email, subject, snippet, received_at)
    values
      (m->>'graph_id', p.id, lower(trim(m->>'from_email')),
       m->>'subject', m->>'snippet',
       nullif(m->>'received_at', '')::timestamptz)
    on conflict (graph_id) do nothing;
    get diagnostics inserted = row_count;
    if inserted = 0 then continue; end if;   -- already recorded, stay quiet

    before_status := p.status;

    -- never reopen a closed lead, but still record the event.
    -- right(): keep the newest 4000 characters so recent replies always show.
    update public.prospects
       set status = 'replied',
           updated_at = now(),
           notes = right(coalesce(notes, '') || E'\n[reply ' ||
                   to_char(coalesce(nullif(m->>'received_at','')::timestamptz, now()),
                           'YYYY-MM-DD HH24:MI') || '] ' ||
                   left(coalesce(m->>'subject', '(no subject)'), 120) || ' — ' ||
                   left(coalesce(m->>'snippet', ''), 200), 4000)
     where id = p.id
       and status not in ('won', 'lost', 'skipped');

    out_rows := out_rows || jsonb_build_object(
      'prospect_id', p.id,
      'company', p.company,
      'contact_name', p.contact_name,
      'email', lower(trim(m->>'from_email')),
      'subject', m->>'subject',
      'snippet', m->>'snippet',
      'received_at', m->>'received_at',
      'status_before', before_status
    );
  end loop;

  return out_rows;
end $$;
grant execute on function public.record_replies(text, jsonb) to anon, authenticated;

-- 5. Only http(s) links from agents -----------------------------------------
create or replace function public.http_or_null(u text)
returns text language sql immutable set search_path to 'public' as $$
  -- http(s) kept; a bare domain gets https://; any other scheme (javascript:, data:) is dropped
  select case when trim(coalesce(u,'')) ~* '^https?://' then trim(u)
              when trim(coalesce(u,'')) ~* '^[a-z][a-z0-9+.-]*:' or trim(coalesce(u,'')) = '' then null
              else 'https://' || trim(u) end;
$$;

create or replace function public.clean_prospect_links()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.website      := public.http_or_null(new.website);
  new.linkedin_url := public.http_or_null(new.linkedin_url);
  new.signal_url   := public.http_or_null(new.signal_url);
  return new;
end $$;
drop trigger if exists clean_prospect_links on public.prospects;
create trigger clean_prospect_links before insert or update on public.prospects
  for each row execute function public.clean_prospect_links();

create or replace function public.clean_signal_link()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.url := public.http_or_null(new.url);
  return new;
end $$;
drop trigger if exists clean_signal_link on public.market_signals;
create trigger clean_signal_link before insert or update on public.market_signals
  for each row execute function public.clean_signal_link();

-- 6. Live agent profile: current plans, only if the old seed text is still there
update public.agent_profile
   set data = jsonb_set(data, '{plans}', to_jsonb(
         'Core Books $900/mo (up to 150 transactions, owner-run). Control $1,600/mo (up to 400 transactions, monthly insights report, 13-week cash forecast). Finance Partner $3,200/mo (up to 1,000 transactions, annual budget, scenarios, lender and investor packs). 8% off paid annually. $500 setup fee. Fixed-price clean-up if needed.'::text)),
       updated_at = now()
 where id = 1 and data->>'plans' like 'Essentials $450%';
