-- Kilo App — Supabase Veritabanı Şeması
-- Supabase Dashboard -> SQL Editor kısmına yapıştırıp "Run" butonuna basın.

create table if not exists public.user_app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_app_data enable row level security;

-- Her kullanıcı yalnızca kendi verisini okuyabilir
create policy "Users can read own data"
  on public.user_app_data
  for select
  using (auth.uid() = user_id);

-- Her kullanıcı yalnızca kendi verisini ekleyebilir
create policy "Users can insert own data"
  on public.user_app_data
  for insert
  with check (auth.uid() = user_id);

-- Her kullanıcı yalnızca kendi verisini güncelleyebilir
create policy "Users can update own data"
  on public.user_app_data
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
