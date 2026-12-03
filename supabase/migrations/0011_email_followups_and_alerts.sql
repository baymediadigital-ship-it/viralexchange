-- 0011_email_followups_and_alerts.sql: valuation follow-up emails and new-listing alerts.
--
-- 1. valuation_leads gets a short email sequence: the report right away (sent by the
--    server action), then two follow-ups (sent by the hourly email-jobs function).
-- 2. listing_alerts: buyers sign up on /listings to be emailed when a channel is
--    listed, optionally only for some niches. Double opt-in: nothing is sent until
--    they click the confirm link.
-- 3. email_optouts: one list for "no more marketing email", used by both.
-- 4. listings.alerted_at: when buyers were told about a listing, so it's sent once.
--
-- Only server code (service role) reads or writes tokens, sequences and alerts.
-- Safe to apply before the matching code ships: it only adds things.

-- 1. Valuation follow-ups ------------------------------------------------------

alter table valuation_leads add column if not exists email_token uuid not null default gen_random_uuid();
alter table valuation_leads add column if not exists followup_step smallint not null default 0;
alter table valuation_leads add column if not exists next_followup_at timestamptz;
create index if not exists valuation_leads_followup_due on valuation_leads (next_followup_at) where next_followup_at is not null;
create index if not exists valuation_leads_email_token on valuation_leads (email_token);

-- The public insert policy stays (the tool works without the service key), but only
-- the server may start a sequence or choose a token.
create or replace function guard_valuation_lead()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if is_trusted_backend() or is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.email_token := gen_random_uuid();
    new.followup_step := 0;
    new.next_followup_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists valuation_leads_guard on valuation_leads;
create trigger valuation_leads_guard before insert on valuation_leads
  for each row execute function guard_valuation_lead();

-- 2. Listing alerts ------------------------------------------------------------

create table if not exists listing_alerts (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254),
  -- Niche keys from the sign-up form (finance, tech, ...). Empty means every niche.
  niches text[] not null default '{}' check (cardinality(niches) <= 12),
  token uuid not null default gen_random_uuid() unique,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  first_touch text check (char_length(first_touch) <= 80),
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists listing_alerts_email_key on listing_alerts (lower(email));

alter table listing_alerts enable row level security;
drop policy if exists "listing_alerts_select_admin" on listing_alerts;
create policy "listing_alerts_select_admin" on listing_alerts for select using (is_admin());
-- No public policies: sign-up, confirm and unsubscribe go through server code.

-- 3. Opt-outs -------------------------------------------------------------------

create table if not exists email_optouts (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table email_optouts enable row level security;
drop policy if exists "email_optouts_select_admin" on email_optouts;
create policy "email_optouts_select_admin" on email_optouts for select using (is_admin());

-- 4. Listings: announce each one once ------------------------------------------

alter table listings add column if not exists alerted_at timestamptz;
-- Everything already live counts as announced, so turning alerts on doesn't
-- send the whole catalogue to the first subscribers.
update listings set alerted_at = now() where alerted_at is null and status <> 'draft';
