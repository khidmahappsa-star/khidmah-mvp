-- Khidmah Financial System
-- 2026-12-24
-- Documentation only: already applied in Supabase.

begin;

-- 1. Financial settings

create table public.financial_settings (
  provider_type text primary key
    check (provider_type in (
      'individual', 'establishment', 'company'
    )),
  commission_percent numeric(5,2) not null
    check (commission_percent between 0 and 100),
  deposit_amount numeric(10,2) not null
    check (deposit_amount >= 0),
  cancellation_fee_percent numeric(5,2)
    not null default 5,
  cancellation_platform_share numeric(5,2)
    not null default 50,
  payout_schedule text not null,
  subscription_fee numeric(10,2)
    not null default 0
);

alter table public.financial_settings
enable row level security;

create policy "Read financial settings"
on public.financial_settings
for select
to authenticated
using (true);

insert into public.financial_settings (
  provider_type,
  commission_percent,
  deposit_amount,
  payout_schedule
)
values
  ('individual', 8, 50, '24_hours'),
  ('establishment', 10, 100, 'weekly'),
  ('company', 10, 100, 'weekly');


-- 2. Provider account types

alter table public.account_profiles
add column provider_type text
references public.financial_settings(provider_type);

alter table public.account_profiles
add column provider_verified boolean
not null default false;

alter table public.account_profiles
add constraint valid_provider_profile
check (
  role = 'provider'
  or (
    provider_type is null
    and provider_verified = false
  )
);

revoke update, insert, delete
on public.account_profiles
from anon, authenticated;


-- 3. Services

create table public.services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null default auth.uid()
    references public.account_profiles(id),
  category_slug text not null
    references public.service_categories(slug),
  title text not null,
  description text,
  price numeric(10,2) not null
    check (price > 0),
  image_url text,
  is_available boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.services
enable row level security;

create policy "Public available services"
on public.services
for select
to anon, authenticated
using (is_available = true);

create policy "Providers manage own services"
on public.services
for all
to authenticated
using (
  provider_id = auth.uid()
  and exists (
    select 1
    from public.account_profiles
    where id = auth.uid()
      and role = 'provider'
  )
)
with check (
  provider_id = auth.uid()
  and exists (
    select 1
    from public.account_profiles p
    join public.financial_settings f
      on p.provider_type = f.provider_type
    where p.id = auth.uid()
      and p.role = 'provider'
      and p.provider_verified = true
      and services.price >= f.deposit_amount
  )
);


-- 4. Bookings

create table public.bookings (
  id uuid primary key default gen_random_uuid(),

  customer_id uuid not null
    references public.account_profiles(id),

  provider_id uuid not null
    references public.account_profiles(id),

  service_id uuid not null
    references public.services(id),

  provider_type text not null
    references public.financial_settings(provider_type),

  total_amount numeric(10,2) not null
    check (total_amount > 0),

  deposit_amount numeric(10,2) not null
    check (deposit_amount >= 0),

  commission_percent numeric(5,2) not null
    check (commission_percent between 0 and 100),

  commission_amount numeric(10,2)
    generated always as (
      round(total_amount * commission_percent / 100, 2)
    ) stored,

  cancellation_fee_percent numeric(5,2)
    not null check (
      cancellation_fee_percent between 0 and 100
    ),

  cancellation_platform_share numeric(5,2)
    not null check (
      cancellation_platform_share between 0 and 100
    ),

  payout_schedule text not null,

  scheduled_at timestamptz not null,

  status text not null default 'pending'
    check (status in (
      'pending',
      'confirmed',
      'in_progress',
      'completed',
      'rescheduled',
      'cancelled_by_customer',
      'cancelled_by_provider',
      'disputed'
    )),

  terms_version text not null,
  terms_accepted_at timestamptz not null,

  completed_at timestamptz,
  created_at timestamptz not null default now(),

  check (deposit_amount <= total_amount),
  check (customer_id <> provider_id)
);

alter table public.bookings
enable row level security;

revoke insert, update, delete
on public.bookings
from anon, authenticated;

create policy "Users read own bookings"
on public.bookings
for select
to authenticated
using (
  customer_id = auth.uid()
  or provider_id = auth.uid()
);


-- 5. Financial transactions

create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid not null
    references public.bookings(id),

  transaction_type text not null
    check (transaction_type in (
      'customer_payment',
      'deposit_payout',
      'provider_payout',
      'platform_commission',
      'payment_gateway_fee',
      'customer_refund',
      'cancellation_provider_share',
      'cancellation_platform_share',
      'deposit_recovery'
    )),

  amount numeric(12,2) not null
    check (amount > 0),

  currency text not null default 'SAR'
    check (currency = 'SAR'),

  status text not null default 'pending'
    check (status in (
      'pending',
      'processing',
      'completed',
      'failed',
      'cancelled'
    )),

  idempotency_key text not null unique,
  payment_reference text,
  scheduled_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index financial_transactions_booking_idx
on public.financial_transactions(booking_id);

alter table public.financial_transactions
enable row level security;

revoke all
on public.financial_transactions
from anon, authenticated;


-- 6. Booking financial summary

create view public.booking_financial_summary
with (security_invoker = true)
as
select
  id as booking_id,
  customer_id,
  provider_id,
  status,
  total_amount,
  deposit_amount,
  commission_amount,

  total_amount - deposit_amount
    as remaining_amount,

  total_amount - commission_amount
    as provider_net_amount,

  least(
    deposit_amount,
    total_amount - commission_amount
  ) as planned_deposit_payout,

  greatest(
    total_amount - commission_amount
    - deposit_amount, 0
  ) as remaining_provider_payout,

  round(
    deposit_amount *
    cancellation_fee_percent / 100, 2
  ) as cancellation_fee,

  round(
    (
      deposit_amount -
      round(deposit_amount *
      cancellation_fee_percent / 100, 2)
    ) * cancellation_platform_share / 100, 2
  ) as cancellation_platform_amount,

  deposit_amount
    - round(deposit_amount *
      cancellation_fee_percent / 100, 2)
    - round(
      (
        deposit_amount -
        round(deposit_amount *
        cancellation_fee_percent / 100, 2)
      ) * cancellation_platform_share / 100, 2
    ) as cancellation_provider_amount,

  case
    when status = 'cancelled_by_customer'
      then total_amount - deposit_amount
    when status = 'cancelled_by_provider'
      then total_amount
    else 0
  end as planned_customer_refund

from public.bookings;

revoke all
on public.booking_financial_summary
from public, anon, authenticated;

grant select
on public.booking_financial_summary
to authenticated;

commit;