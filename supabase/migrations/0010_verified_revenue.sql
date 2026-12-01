-- 0010_verified_revenue.sql: a verified monthly revenue figure on listings.
--
-- listings.monthly_revenue_usd is what the seller told us. It stays private.
-- verified_monthly_revenue_usd is what an admin checked in the channel's YouTube
-- Studio (average of the last 3 months). Only admins (or the server / dashboard)
-- can set it, and only it is shown publicly.
--
-- Safe to apply before the matching code ships: it only adds columns and appends
-- them to the end of listings_public.

alter table listings add column if not exists verified_monthly_revenue_usd numeric(12,2)
  check (verified_monthly_revenue_usd >= 0);
alter table listings add column if not exists revenue_verified_at timestamptz;

create or replace function guard_verified_revenue()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if is_trusted_backend() or is_admin() then
    -- Stamp the date whenever the figure is set or changed; clear it with the figure.
    if tg_op = 'INSERT' then
      new.revenue_verified_at := case when new.verified_monthly_revenue_usd is null then null else coalesce(new.revenue_verified_at, now()) end;
    elsif new.verified_monthly_revenue_usd is distinct from old.verified_monthly_revenue_usd then
      new.revenue_verified_at := case when new.verified_monthly_revenue_usd is null then null else now() end;
    end if;
    return new;
  end if;

  -- Everyone else (sellers): can never set or change it.
  if tg_op = 'INSERT' then
    new.verified_monthly_revenue_usd := null;
    new.revenue_verified_at := null;
  elsif new.verified_monthly_revenue_usd is distinct from old.verified_monthly_revenue_usd
     or new.revenue_verified_at is distinct from old.revenue_verified_at then
    raise exception 'Only admins can set verified revenue.';
  end if;
  return new;
end;
$$;

drop trigger if exists listings_guard_verified_revenue on listings;
create trigger listings_guard_verified_revenue before insert or update on listings
  for each row execute function guard_verified_revenue();

-- Same columns as 0007, in the same order, plus the verified figure and its date.
create or replace view listings_public as
select
  id,
  niche,
  sub_niche,
  subscribers,
  monthly_views,
  asking_price_usd,
  monetization,
  language,
  account_age_months,
  created_at,
  verified_monthly_revenue_usd,
  revenue_verified_at
from listings
where status = 'available';
