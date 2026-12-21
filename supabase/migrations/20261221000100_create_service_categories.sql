begin;

create table public.service_categories (
  slug text primary key,
  name_ar text not null,
  sort_order integer not null
);

alter table public.service_categories
enable row level security;

revoke all on public.service_categories
from anon, authenticated;

grant select on public.service_categories
to anon, authenticated;

create policy "Read service categories"
on public.service_categories
for select
to anon, authenticated
using (true);

insert into public.service_categories
(slug, name_ar, sort_order)
values
('cleaning', 'تنظيف', 1),
('hospitality', 'ضيافة', 2),
('coffee', 'قهوجي', 3),
('reception', 'استقبال', 4),
('events', 'مناسبات', 5),
('gifts', 'هدايا وورود وتوزيعات', 6);

commit;