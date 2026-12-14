-- Site forms: newsletter signup (double opt-in), contact enquiries, client quotes.
-- Applied to project iybmvgqfhuyotbbodiae on 8 Dec; kept here so a fresh
-- environment can be rebuilt from the repo.

create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text default 'site',
  token text not null default replace(gen_random_uuid()::text,'-',''),
  confirmed_at timestamptz,
  confirm_sent_at timestamptz,
  welcomed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.subscribers enable row level security;
drop policy if exists "admin reads subscribers" on public.subscribers;
create policy "admin reads subscribers" on public.subscribers
  for select to authenticated using (public.is_admin());

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text, email text not null, message text not null,
  source text default 'contact',
  notified boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.enquiries enable row level security;
drop policy if exists "admin reads enquiries" on public.enquiries;
create policy "admin reads enquiries" on public.enquiries
  for select to authenticated using (public.is_admin());

create table if not exists public.case_studies (
  id uuid primary key default gen_random_uuid(),
  client_label text not null,
  sector text, headline_metric text, story text not null,
  quote text, quote_author text,
  published boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.case_studies enable row level security;
drop policy if exists "anyone reads published case studies" on public.case_studies;
create policy "anyone reads published case studies" on public.case_studies
  for select to anon, authenticated using (published = true);
drop policy if exists "admin manages case studies" on public.case_studies;
create policy "admin manages case studies" on public.case_studies
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Public writes go through SECURITY DEFINER functions; the tables stay closed.
create or replace function public.subscribe(p_email text, p_source text default 'site')
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(trim(coalesce(p_email,'')));
begin
  if e !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
    return jsonb_build_object('ok', false, 'error', 'That email address does not look right.');
  end if;
  insert into public.subscribers (email, source, token)
  values (e, coalesce(nullif(p_source,''),'site'), replace(gen_random_uuid()::text,'-',''))
  on conflict (email) do nothing;
  return jsonb_build_object('ok', true, 'status', 'pending');
end $$;

create or replace function public.confirm_subscription(p_token text)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare hit int;
begin
  update public.subscribers set confirmed_at = now()
   where token = p_token and confirmed_at is null;
  get diagnostics hit = row_count;
  return hit > 0;
end $$;

create or replace function public.submit_enquiry(p_name text, p_email text, p_message text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(trim(coalesce(p_email,'')));
begin
  if e !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
    return jsonb_build_object('ok', false, 'error', 'Please check the email address.');
  end if;
  if length(trim(coalesce(p_message,''))) < 10 then
    return jsonb_build_object('ok', false, 'error', 'A sentence or two is enough.');
  end if;
  insert into public.enquiries (name, email, message)
  values (trim(coalesce(p_name,'')), e, left(trim(p_message), 4000));
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.subscribe(text, text) to anon, authenticated;
grant execute on function public.confirm_subscription(text) to anon, authenticated;
grant execute on function public.submit_enquiry(text, text, text) to anon, authenticated;

-- Key-protected helpers used by the scheduled watcher scripts (reply watcher, subscriber mailer,
-- enquiry notifier). Those scripts run outside this repo; see SETUP.md.
create or replace function public.pending_subscribers(p_key text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare expected text;
begin
  select key_hash into expected from public.reply_watch_secret where id=1;
  if expected is null or encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') <> expected then
    raise exception 'unauthorized' using errcode='28000';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'email',email,'token',token,'source',source))
    from public.subscribers
    where confirmed_at is null and confirm_sent_at is null and created_at > now() - interval '14 days'), '[]'::jsonb);
end $$;

create or replace function public.mark_confirmed_sent(p_key text, p_ids jsonb) returns int
language plpgsql security definer set search_path to 'public' as $$
declare expected text; n int;
begin
  select key_hash into expected from public.reply_watch_secret where id=1;
  if expected is null or encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') <> expected then
    raise exception 'unauthorized' using errcode='28000';
  end if;
  update public.subscribers set confirm_sent_at = now()
   where id in (select (jsonb_array_elements_text(p_ids))::uuid);
  get diagnostics n = row_count; return n;
end $$;

create or replace function public.pending_enquiries(p_key text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare expected text;
begin
  select key_hash into expected from public.reply_watch_secret where id=1;
  if expected is null or encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') <> expected then
    raise exception 'unauthorized' using errcode='28000';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'email',email,'message',message,'created_at',created_at) order by created_at)
    from public.enquiries where not notified limit 20), '[]'::jsonb);
end $$;

create or replace function public.mark_enquiries_notified(p_key text, p_ids jsonb) returns int
language plpgsql security definer set search_path to 'public' as $$
declare expected text; n int;
begin
  select key_hash into expected from public.reply_watch_secret where id=1;
  if expected is null or encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') <> expected then
    raise exception 'unauthorized' using errcode='28000';
  end if;
  update public.enquiries set notified = true
   where id in (select (jsonb_array_elements_text(p_ids))::uuid);
  get diagnostics n = row_count; return n;
end $$;

create or replace function public.admin_queue(p_key text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare expected text; out jsonb;
begin
  select key_hash into expected from public.reply_watch_secret where id=1;
  if expected is null or encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') <> expected then
    raise exception 'unauthorized' using errcode='28000';
  end if;
  select jsonb_build_object(
    'drafts_due', (select count(*) from public.outreach o join public.prospects p on p.id=o.prospect_id
                    where o.status in ('draft','failed') and o.due_at <= now() and p.status in ('new','contacted')),
    'drafts_total', (select count(*) from public.outreach where status='draft'),
    'replies_24h', (select count(*) from public.reply_events where created_at > now() - interval '24 hours'),
    'replies_total', (select count(*) from public.reply_events),
    'enquiries_new', (select count(*) from public.enquiries where not notified),
    'subscribers_new', (select count(*) from public.subscribers where confirmed_at is null and created_at > now() - interval '24 hours'),
    'calls_booked', (select count(*) from public.prospects where status='call_booked')
  ) into out;
  return out;
end $$;

create or replace function public.followup_candidates(p_key text, p_days int default 4)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare expected text;
begin
  select key_hash into expected from public.reply_watch_secret where id=1;
  if expected is null or encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') <> expected then
    raise exception 'unauthorized' using errcode='28000';
  end if;
  return coalesce((
    select jsonb_agg(x) from (
      select p.id as prospect_id, p.contact_name as contact,
        coalesce((select o.channel from public.outreach o where o.prospect_id=p.id and o.status='sent'
                  order by o.step desc limit 1), 'email') as channel,
        (select o.subject from public.outreach o where o.prospect_id=p.id and o.status='sent' and o.subject is not null
         order by o.step desc limit 1) as subject
      from public.prospects p
      where p.status='contacted'
        and p.last_contact_at is not null
        and p.last_contact_at < now() - (p_days || ' days')::interval
        and not exists (select 1 from public.outreach o where o.prospect_id=p.id
                        and o.step >= 2 and o.status in ('draft','approved','sent'))
      limit 25) x), '[]'::jsonb);
end $$;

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
    if exists (select 1 from public.outreach o where o.prospect_id=(r->>'prospect_id')::uuid
               and o.step >= 2 and o.status in ('draft','approved','sent')) then continue; end if;
    insert into public.outreach (prospect_id, channel, step, subject, body, status, kind, due_at)
    values ((r->>'prospect_id')::uuid, coalesce(r->>'channel','email'), 2, nullif(r->>'subject',''),
            r->>'body', 'draft', 'discovery', now());
    get diagnostics hit = row_count; n := n + hit;
  end loop;
  return n;
end $$;

grant execute on function public.pending_subscribers(text) to anon, authenticated;
grant execute on function public.mark_confirmed_sent(text, jsonb) to anon, authenticated;
grant execute on function public.pending_enquiries(text) to anon, authenticated;
grant execute on function public.mark_enquiries_notified(text, jsonb) to anon, authenticated;
grant execute on function public.admin_queue(text) to anon, authenticated;
grant execute on function public.followup_candidates(text, int) to anon, authenticated;
grant execute on function public.create_followup_drafts(text, jsonb) to anon, authenticated;
