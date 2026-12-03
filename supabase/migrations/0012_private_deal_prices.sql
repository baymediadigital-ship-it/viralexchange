-- 0012_private_deal_prices.sql: per-deal prices are private unless an admin opts in.
--
-- deals_public_pipeline showed each deal's asking price, and the sale price once
-- closed, next to the channel name. Prices now show only where deals.price_public
-- is true (default false, so every existing and new deal is private). Totals stay
-- public through deals_public_totals, which never exposes a single deal. Its volume is
-- rounded down to the nearest $10,000, so watching the total change when one deal
-- closes doesn't give that deal's price away.
--
-- Set price_public in the Supabase table editor for a deal whose price may be shown.

alter table deals add column if not exists price_public boolean not null default false;

-- Same columns, names and types as 0003; only the two price expressions change. The cast
-- keeps asking_price_usd numeric(12,2) (closed_price_usd was already plain numeric in 0003):
-- create or replace view can't change a column's type.
create or replace view deals_public_pipeline as
select
  id,
  case when stage = 'closed' then channel_name else null end as channel_name,
  niche,
  subscribers_snapshot,
  (case when price_public then asking_price_usd else null end)::numeric(12,2) as asking_price_usd,
  stage,
  case when stage = 'closed' and price_public then closed_price_usd else null end as closed_price_usd,
  close_date,
  created_at
from deals
order by created_at desc;

create or replace view deals_public_totals as
select
  count(*) filter (where stage = 'closed')::int as sold,
  (floor(coalesce(sum(closed_price_usd) filter (where stage = 'closed'), 0) / 10000) * 10000)::bigint as volume_floor_usd
from deals;

grant select on deals_public_totals to anon, authenticated;
