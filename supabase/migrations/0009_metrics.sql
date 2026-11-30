-- 0009_metrics.sql: privacy-friendly analytics, lead sources and the admin metrics report.
--
-- Visits are counted without cookies or device storage. A "visitor" is a hash of
-- IP + browser + a salt that rotates daily and is deleted the next day, so the
-- hash can't be reversed or linked across days, and no IP address is stored.

create extension if not exists pgcrypto with schema extensions;

create table if not exists analytics_salts (
  day date primary key,
  salt text not null
);
alter table analytics_salts enable row level security; -- no policies: never readable through the API

create table if not exists analytics_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (name in ('pageview', 'valuation_run')),
  path text not null check (char_length(path) <= 300),
  referrer_host text check (char_length(referrer_host) <= 120),
  utm_source text check (char_length(utm_source) <= 60),
  utm_medium text check (char_length(utm_medium) <= 60),
  utm_campaign text check (char_length(utm_campaign) <= 80),
  device text check (device in ('mobile', 'tablet', 'desktop')),
  country text check (char_length(country) <= 2),
  visitor text not null
);
create index if not exists analytics_events_created_at on analytics_events (created_at);
alter table analytics_events enable row level security;
drop policy if exists "analytics_events_select_admin" on analytics_events;
create policy "analytics_events_select_admin" on analytics_events for select using (is_admin());

-- Internal: today's salted visitor hash. Not callable through the API.
create or replace function analytics_visitor(p_ip text, p_ua text)
returns text
language plpgsql
security definer set search_path = public, extensions
as $$
declare
  s text;
begin
  delete from analytics_salts where day < current_date;
  insert into analytics_salts (day, salt) values (current_date, encode(gen_random_bytes(16), 'hex'))
    on conflict (day) do nothing;
  select salt into s from analytics_salts where day = current_date;
  return left(encode(digest(s || '|' || coalesce(p_ip, '') || '|' || coalesce(p_ua, ''), 'sha256'), 'hex'), 16);
end;
$$;
revoke all on function analytics_visitor(text, text) from public, anon, authenticated;

-- Called by the site's /api/t route. Inputs are clamped; unknown event names are ignored.
create or replace function track_event(
  p_name text,
  p_path text,
  p_referrer_host text,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_device text,
  p_country text,
  p_ip text,
  p_ua text
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if p_name not in ('pageview', 'valuation_run') then
    return;
  end if;
  insert into analytics_events (name, path, referrer_host, utm_source, utm_medium, utm_campaign, device, country, visitor)
  values (
    p_name,
    left(coalesce(nullif(p_path, ''), '/'), 300),
    left(nullif(lower(p_referrer_host), ''), 120),
    left(nullif(lower(p_utm_source), ''), 60),
    left(nullif(lower(p_utm_medium), ''), 60),
    left(nullif(p_utm_campaign, ''), 80),
    case when p_device in ('mobile', 'tablet', 'desktop') then p_device end,
    left(nullif(upper(p_country), ''), 2),
    analytics_visitor(p_ip, p_ua)
  );
end;
$$;
revoke all on function track_event(text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function track_event(text, text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- Where each lead came from: what they told us, and where their visit started.
alter table listings add column if not exists heard_from text check (char_length(heard_from) <= 40);
alter table listings add column if not exists first_touch text check (char_length(first_touch) <= 80);
alter table valuation_leads add column if not exists first_touch text check (char_length(first_touch) <= 80);
alter table acquisition_applications add column if not exists heard_from text check (char_length(heard_from) <= 40);
alter table acquisition_applications add column if not exists first_touch text check (char_length(first_touch) <= 80);
alter table listing_inquiries add column if not exists first_touch text check (char_length(first_touch) <= 80);

-- When a listing first went live, for "how fast do listings get interest".
alter table listings add column if not exists approved_at timestamptz;
update listings set approved_at = created_at -- best available for listings approved before this column existed
  where approved_at is null and status in ('available', 'pending_sale', 'sold');

create or replace function stamp_listing_approval()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'available' and new.approved_at is null then
    new.approved_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists listings_stamp_approval on listings;
create trigger listings_stamp_approval before insert or update of status on listings
  for each row execute function stamp_listing_approval();

-- One report for /admin/metrics and the weekly email. Admins (or the server) only.
create or replace function admin_metrics(p_days int default 7)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  d int := least(greatest(coalesce(p_days, 7), 1), 365);
  since timestamptz := now() - make_interval(days => d);
  prev timestamptz := now() - make_interval(days => 2 * d);
  result jsonb;
begin
  if not (is_admin() or is_trusted_backend()) then
    raise exception 'not allowed';
  end if;

  with
  ev as (select * from analytics_events where created_at >= prev),
  -- Visitor hashes reset daily, so visitors are counted per day and summed.
  daily as (
    select created_at >= since as cur, count(distinct (visitor, created_at::date)) as visitors, count(*) filter (where name = 'pageview') as pageviews
    from ev group by 1
  ),
  landings as (
    -- A visit's source is its first pageview of the day.
    select distinct on (visitor, created_at::date) created_at, path, referrer_host, utm_source, device
    from ev where name = 'pageview' and created_at >= since
    order by visitor, created_at::date, created_at
  ),
  leads as (
    select 'valuation' as kind, null::text as heard_from, first_touch, created_at from valuation_leads
    union all select 'listing', heard_from, first_touch, created_at from listings where seller_id is not null
    union all select 'buyer_application', heard_from, first_touch, created_at from acquisition_applications
    union all select 'inquiry', null, first_touch, created_at from listing_inquiries
  ),
  recent_listings as (
    -- Approved 14 to 90 days ago, so each has had a full two weeks to attract interest.
    select l.id, l.approved_at,
      (select min(i.created_at) from listing_inquiries i where i.listing_id = l.id) as first_inquiry
    from listings l
    where l.approved_at between now() - interval '90 days' and now() - interval '14 days'
  )
  select jsonb_build_object(
    'days', d,
    'generated_at', now(),
    'traffic', jsonb_build_object(
      'visitors', coalesce((select visitors from daily where cur), 0),
      'visitors_prev', coalesce((select visitors from daily where not cur), 0),
      'pageviews', coalesce((select pageviews from daily where cur), 0),
      'sources', coalesce((
        select jsonb_agg(x order by x.visits desc) from (
          select coalesce('utm:' || utm_source, referrer_host, 'direct') as source, count(*) as visits
          from landings group by 1 order by 2 desc limit 10
        ) x), '[]'::jsonb),
      'landing_pages', coalesce((
        select jsonb_agg(x order by x.visits desc) from (
          select path, count(*) as visits from landings group by 1 order by 2 desc limit 8
        ) x), '[]'::jsonb),
      'mobile_share', (select round(100.0 * count(*) filter (where device = 'mobile') / nullif(count(*), 0)) from landings)
    ),
    'funnel', jsonb_build_object(
      'valuations_run', (select count(*) from ev where name = 'valuation_run' and created_at >= since),
      'valuation_leads', (select count(*) from valuation_leads where created_at >= since),
      'signups', (select count(*) from profiles where created_at >= since),
      'listings_submitted', (select count(*) from listings where seller_id is not null and created_at >= since),
      'listings_approved', (select count(*) from listings where approved_at >= since),
      'inquiries', (select count(*) from listing_inquiries where created_at >= since),
      'buyer_applications', (select count(*) from acquisition_applications where created_at >= since),
      'deals_closed', (select count(*) from deals where stage = 'closed' and close_date >= since::date),
      'volume_closed', (select coalesce(sum(closed_price_usd), 0) from deals where stage = 'closed' and close_date >= since::date)
    ),
    'lead_sources', jsonb_build_object(
      'told_us', coalesce((
        select jsonb_agg(x order by x.leads desc) from (
          select heard_from as source, count(*) as leads from leads
          where created_at >= since and heard_from is not null group by 1
        ) x), '[]'::jsonb),
      'landed_from', coalesce((
        select jsonb_agg(x order by x.leads desc) from (
          select first_touch as source, kind, count(*) as leads from leads
          where created_at >= since and first_touch is not null group by 1, 2
        ) x), '[]'::jsonb),
      'untracked', (select count(*) from leads where created_at >= since and first_touch is null and heard_from is null)
    ),
    'marketplace', jsonb_build_object(
      'live_listings', (select count(*) from listings where status = 'available'),
      'pending_review', (select count(*) from listings where status = 'draft' and seller_id is not null),
      'pipeline', (select coalesce(jsonb_object_agg(stage, n), '{}'::jsonb) from (
        select stage::text, count(*) as n from deals where stage not in ('closed', 'lost') group by 1) s),
      'listings_checked', (select count(*) from recent_listings),
      'listings_with_inquiry_14d', (select count(*) from recent_listings where first_inquiry <= approved_at + interval '14 days'),
      'median_days_to_first_inquiry', (
        select round((percentile_cont(0.5) within group (order by extract(epoch from first_inquiry - approved_at) / 86400))::numeric, 1)
        from recent_listings where first_inquiry is not null)
    )
  ) into result;

  return result;
end;
$$;
revoke all on function admin_metrics(int) from public, anon;
grant execute on function admin_metrics(int) to authenticated, service_role;
