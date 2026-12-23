begin;

create table public.account_profiles (
  id uuid primary key
    references auth.users(id) on delete cascade,
  role text not null default 'customer'
    check (role in ('customer', 'provider')),
  created_at timestamptz not null default now()
);

alter table public.account_profiles
enable row level security;

revoke all on public.account_profiles
from public, anon, authenticated;

grant select on public.account_profiles
to authenticated;

create policy "Users read own account"
on public.account_profiles
for select
to authenticated
using ((select auth.uid()) = id);

create function public.create_account_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.account_profiles (id, role)
  values (
    new.id,
    case
      when new.raw_user_meta_data ->> 'role' = 'provider'
      then 'provider'
      else 'customer'
    end
  );
  return new;
end;
$$;

revoke all on function public.create_account_profile()
from public, anon, authenticated;

create trigger on_khidmah_user_created
after insert on auth.users
for each row
execute function public.create_account_profile();

insert into public.account_profiles (id, role)
select id, 'customer'
from auth.users
on conflict (id) do nothing;

commit;