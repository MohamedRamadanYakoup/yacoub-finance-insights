-- Reply watcher: record inbound replies to outreach and flag the lead.
--
-- Two tables and one function.
--   reply_watch_secret  holds a sha256 of a shared key. RLS on, no policies:
--                       only the SECURITY DEFINER function below can read it.
--                       Keep exactly one row (id = 1).
--   reply_events        one row per inbound message, unique on graph_id so
--                       re-posting an overlapping window is harmless.
--   record_replies()    called by the watcher with the key; matches a message
--                       to a prospect by sender address, flips the lead to
--                       'replied' and appends a dated note. Returns only the
--                       newly recorded events, so the alert never repeats.

create table if not exists public.reply_watch_secret (
  id        int primary key default 1 check (id = 1),
  key_hash  text not null
);

alter table public.reply_watch_secret enable row level security;
-- Deliberately no policies: nobody except a SECURITY DEFINER function reads this.

create table if not exists public.reply_events (
  graph_id     text primary key,
  prospect_id  uuid references public.prospects(id) on delete cascade,
  from_email   text not null,
  subject      text,
  snippet      text,
  received_at  timestamptz,
  created_at   timestamptz not null default now()
);

alter table public.reply_events enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reply_events'
      and policyname = 'admin reads replies'
  ) then
    create policy "admin reads replies" on public.reply_events
      for select to authenticated using (public.is_admin());
  end if;
end $$;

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

    -- never reopen a closed lead, but still record the event
    update public.prospects
       set status = 'replied',
           updated_at = now(),
           notes = left(coalesce(notes, '') || E'\n[reply ' ||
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

-- The watcher calls this with the publishable key, so anon needs EXECUTE.
grant execute on function public.record_replies(text, jsonb) to anon, authenticated;
