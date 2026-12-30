-- Portfolio visit metrics. Lives in its own schema; the only things added to
-- "public" are the two functions the site calls. No table is reachable
-- directly through the API. IPs are never stored: they are hashed with a salt
-- that changes daily and is deleted afterwards.
create schema portfolio_web;
revoke all on schema portfolio_web from public, anon, authenticated;

create table portfolio_web.config (only_row boolean primary key default true check (only_row), key_hash text not null);
create table portfolio_web.salts (day date primary key, salt text not null);
create table portfolio_web.visits (
  id uuid primary key,
  at timestamptz not null default now(),
  visitor text not null,
  country text, region text, city text,
  source text not null default 'Directo', campaign text,
  device text, os text, browser text, lang text,
  seconds int not null default 0,
  furthest text,
  sections jsonb not null default '{}'
);
create index visits_at_idx on portfolio_web.visits (at);
create table portfolio_web.events (
  id bigint generated always as identity primary key,
  visit_id uuid not null references portfolio_web.visits (id) on delete cascade,
  at timestamptz not null default now(),
  type text not null check (type in ('open', 'contact', 'click')),
  name text not null,
  place text
);
create index events_visit_idx on portfolio_web.events (visit_id);
alter table portfolio_web.config enable row level security;
alter table portfolio_web.salts enable row level security;
alter table portfolio_web.visits enable row level security;
alter table portfolio_web.events enable row level security;

create function public.portfolio_track(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := (p->>'id')::uuid;
  v_salt text;
  v_sections jsonb := case when jsonb_typeof(p->'sections') = 'object' then p->'sections' else '{}'::jsonb end;
  v_seconds int := least(greatest(coalesce((p->>'seconds')::int, 0), 0), 14400);
begin
  if pg_catalog.length(p::text) > 8000 then return; end if;

  if not exists (select 1 from portfolio_web.visits where id = v_id) then
    -- Ceiling so nobody can fill the database
    if (select count(*) from portfolio_web.visits where at > now() - interval '1 day') >= 5000 then return; end if;
    insert into portfolio_web.salts values (current_date, gen_random_uuid()::text) on conflict do nothing;
    delete from portfolio_web.salts where day < current_date;
    delete from portfolio_web.visits where at < now() - interval '13 months';
    select salt into v_salt from portfolio_web.salts where day = current_date;
    insert into portfolio_web.visits (id, visitor, country, region, city, source, campaign, device, os, browser)
    values (
      v_id,
      left(encode(sha256(convert_to(v_salt || coalesce(p->>'ip', '') || coalesce(p->>'ua', ''), 'UTF8')), 'hex'), 20),
      left(p->>'country', 2), left(p->>'region', 40), left(p->>'city', 80),
      left(coalesce(nullif(p->>'source', ''), 'Directo'), 60), left(p->>'campaign', 60),
      left(coalesce(p->>'device', 'Otro'), 20), left(coalesce(p->>'os', 'Otro'), 20), left(coalesce(p->>'browser', 'Otro'), 30)
    ) on conflict do nothing;
  end if;

  update portfolio_web.visits set
    lang = coalesce(left(p->>'lang', 2), lang),
    furthest = coalesce(left(p->>'furthest', 40), furthest),
    sections = case when v_seconds >= seconds then v_sections else sections end,
    seconds = greatest(seconds, v_seconds)
  where id = v_id and at > now() - interval '1 day';
  if not found then return; end if;

  if jsonb_typeof(p->'events') = 'array' and (select count(*) from portfolio_web.events where visit_id = v_id) < 100 then
    insert into portfolio_web.events (visit_id, type, name, place)
    select v_id, e->>'type', left(e->>'name', 80), left(e->>'place', 80)
    from jsonb_array_elements(p->'events') e
    where e->>'type' in ('open', 'contact', 'click') and e->>'name' is not null
    limit 20;
  end if;
end $$;

create function public.portfolio_stats(p_key text, p_days int, p_tz text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  tz text := coalesce((select name from pg_catalog.pg_timezone_names where name = p_tz), 'America/Argentina/Buenos_Aires');
  n int := least(greatest(p_days, 1), 365);
  today date := (now() at time zone tz)::date;
  t0 timestamptz := (today - (n - 1))::timestamp at time zone tz;
  tp timestamptz := (today - (2 * n - 1))::timestamp at time zone tz;
begin
  if not exists (select 1 from portfolio_web.config where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex')) then
    return null;
  end if;
  return (
    with
    allv as (
      select v.*, exists (select 1 from portfolio_web.events e where e.visit_id = v.id and e.type = 'contact') as contacted
      from portfolio_web.visits v where v.at >= tp
    ),
    v as (select * from allv where at >= t0),
    ev as (select e.*, x.at as visit_at from portfolio_web.events e join v x on x.id = e.visit_id),
    dims as (
      select d.dim, d.name, count(*) as visits, count(*) filter (where v.contacted) as contacts
      from v cross join lateral (values
        ('source', v.source), ('campaign', v.campaign), ('country', v.country),
        ('city', case when v.city is not null then v.city || '|' || coalesce(v.country, '') end),
        ('device', v.device), ('os', v.os), ('browser', v.browser), ('lang', v.lang)
      ) d(dim, name)
      where d.name is not null group by 1, 2
    )
    select jsonb_build_object(
      'tz', tz,
      'now', (select jsonb_build_object('visits', count(*), 'visitors', count(distinct visitor), 'contacts', count(*) filter (where contacted),
        'seconds', coalesce(percentile_cont(0.5) within group (order by seconds), 0)) from v),
      'before', (select jsonb_build_object('visits', count(*), 'visitors', count(distinct visitor), 'contacts', count(*) filter (where contacted),
        'seconds', coalesce(percentile_cont(0.5) within group (order by seconds), 0)) from allv where at < t0),
      'days', (select jsonb_agg(jsonb_build_object('label', d.day, 'visits', coalesce(c.visits, 0), 'contacts', coalesce(c.contacts, 0)) order by d.day)
        from (select today - g as day from generate_series(0, n - 1) g) d
        left join (select (at at time zone tz)::date as day, count(*) visits, count(*) filter (where contacted) contacts from v group by 1) c using (day)),
      'hours', (select jsonb_agg(jsonb_build_object('label', g, 'visits', coalesce(c.visits, 0), 'contacts', coalesce(c.contacts, 0)) order by g)
        from generate_series(0, 23) g
        left join (select extract(hour from at at time zone tz)::int as h, count(*) visits, count(*) filter (where contacted) contacts from v group by 1) c on c.h = g),
      'dims', (select coalesce(jsonb_object_agg(dim, rows), '{}') from (
        select dim, jsonb_agg(jsonb_build_object('name', name, 'visits', visits, 'contacts', contacts) order by visits desc, name) rows from dims group by dim) q),
      'sections', (select coalesce(jsonb_object_agg(k, jsonb_build_object('visits', c, 'seconds', s)), '{}') from (
        select s.key k, count(*) c, percentile_cont(0.5) within group (order by (s.value #>> '{}')::numeric) s
        from v cross join lateral jsonb_each(v.sections) s where jsonb_typeof(s.value) = 'number' group by 1) q),
      'events', (select coalesce(jsonb_agg(jsonb_build_object('type', type, 'name', name, 'place', place, 'count', c, 'visits', vs) order by c desc, name), '[]') from (
        select type, name, case when type = 'open' then null else place end place, count(*) c, count(distinct visit_id) vs from ev group by 1, 2, 3) q),
      'recent', (select coalesce(jsonb_agg(r order by r->>'at' desc), '[]') from (
        select jsonb_build_object('at', at, 'country', country, 'city', city, 'source', source, 'campaign', campaign, 'device', device, 'os', os,
          'seconds', seconds, 'furthest', furthest,
          'events', (select coalesce(jsonb_agg(jsonb_build_object('type', type, 'name', name) order by e.id), '[]') from portfolio_web.events e where e.visit_id = v.id)) r
        from v order by at desc limit 40) q)
    )
  );
end $$;

revoke all on function public.portfolio_track(jsonb) from public, anon, authenticated;
revoke all on function public.portfolio_stats(text, int, text) from public, anon, authenticated;
grant execute on function public.portfolio_track(jsonb) to anon;
grant execute on function public.portfolio_stats(text, int, text) to anon;

-- The panel password is stored only as a hash and is set apart from this file:
--   insert into portfolio_web.config (key_hash) values (encode(sha256('...'), 'hex'));
