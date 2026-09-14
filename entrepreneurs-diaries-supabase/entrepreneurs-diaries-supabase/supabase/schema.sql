-- Entrepreneur's Diaries — Supabase schema
-- Run this in Supabase Dashboard → SQL Editor → New query → Run.

-- 1) Key/value store. Public rows are readable by everyone (storefront).
--    Private rows (vendor ledger, passcode) are readable only when logged in.
create table if not exists public.kv (
  key        text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.kv enable row level security;

-- anyone (incl. logged-out shoppers) can read only the "pub:" rows
create policy "read public rows"  on public.kv for select using ( key like 'pub:%' );
-- logged-in admin can read everything (incl. "priv:" rows)
create policy "admin read all"    on public.kv for select to authenticated using ( true );
-- only logged-in admin can write
create policy "admin insert"      on public.kv for insert to authenticated with check ( true );
create policy "admin update"      on public.kv for update to authenticated using ( true ) with check ( true );
create policy "admin delete"      on public.kv for delete to authenticated using ( true );

-- 2) Public storage bucket for product images (full quality, no 5MB cap).
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "public read images"  on storage.objects for select using ( bucket_id = 'product-images' );
create policy "admin upload images" on storage.objects for insert to authenticated with check ( bucket_id = 'product-images' );
create policy "admin update images" on storage.objects for update to authenticated using ( bucket_id = 'product-images' );
create policy "admin delete images" on storage.objects for delete to authenticated using ( bucket_id = 'product-images' );
