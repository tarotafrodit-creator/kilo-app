-- Kilo App — Supabase Veritabanı Şeması
-- Supabase Dashboard -> SQL Editor kısmına yapıştırıp "Run" butonuna basın.

create table if not exists public.user_app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.user_app_data to authenticated;

alter table public.user_app_data enable row level security;

drop policy if exists "Users can read own data" on public.user_app_data;
create policy "Users can read own data"
  on public.user_app_data
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own data" on public.user_app_data;
create policy "Users can insert own data"
  on public.user_app_data
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own data" on public.user_app_data;
create policy "Users can update own data"
  on public.user_app_data
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own data" on public.user_app_data;
create policy "Users can delete own data"
  on public.user_app_data
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Play Store uyumlu kalıcı hesap silme fonksiyonu
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  delete from public.user_app_data where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
