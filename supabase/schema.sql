-- ============================================================================
-- .ИЛЕНИОР (ilenior) — Supabase Database, Auth, Storage & RLS Schema
-- Run this script in your Supabase Project -> SQL Editor
-- ============================================================================

-- 1. Storefront Configuration Table (single-row CMS document)
create table if not exists public.storefront_config (
  id text primary key default 'main',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2. Portfolio Works Table
create table if not exists public.portfolio_items (
  id text primary key,
  title text not null,
  category text not null,
  excerpt text not null,
  full_text text not null,
  image_url text not null,
  status text not null check (status in ('Showcase', '1x sale available', 'Sold')),
  character_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Admin Rich-Text Notes (Apple Pages-style)
create table if not exists public.admin_notes (
  id text primary key,
  title text not null,
  content_html text not null,
  updated_at timestamptz not null default now()
);

-- 4. Admin Symbol & Code Notes
create table if not exists public.symbol_entries (
  id text primary key,
  category text not null,
  label text not null,
  symbol text not null,
  created_at timestamptz not null default now()
);

-- 5. Admin Security Table (Hashed 6-digit PIN & Admin Email Verification)
create table if not exists public.admin_security (
  id text primary key default 'primary',
  admin_email text not null,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Buyers: Read-only (SELECT) on storefront_config & portfolio_items
-- Admin (authenticated): Full CRUD on all tables; admin_notes/symbol_entries/admin_security locked from public
-- ============================================================================

alter table public.storefront_config enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.admin_notes enable row level security;
alter table public.symbol_entries enable row level security;
alter table public.admin_security enable row level security;

-- Storefront Config Policies
drop policy if exists "Public can read storefront config" on public.storefront_config;
create policy "Public can read storefront config"
  on public.storefront_config for select
  using (true);

drop policy if exists "Authenticated admin can modify storefront config" on public.storefront_config;
create policy "Authenticated admin can modify storefront config"
  on public.storefront_config for all
  to authenticated
  using (true)
  with check (true);

-- Portfolio Policies
drop policy if exists "Public can read portfolio items" on public.portfolio_items;
create policy "Public can read portfolio items"
  on public.portfolio_items for select
  using (true);

drop policy if exists "Authenticated admin can manage portfolio items" on public.portfolio_items;
create policy "Authenticated admin can manage portfolio items"
  on public.portfolio_items for all
  to authenticated
  using (true)
  with check (true);

-- Admin Notes Policies (Admin Only)
drop policy if exists "Authenticated admin can manage notes" on public.admin_notes;
create policy "Authenticated admin can manage notes"
  on public.admin_notes for all
  to authenticated
  using (true)
  with check (true);

-- Symbol Entries Policies (Admin Only)
drop policy if exists "Authenticated admin can manage symbols" on public.symbol_entries;
create policy "Authenticated admin can manage symbols"
  on public.symbol_entries for all
  to authenticated
  using (true)
  with check (true);

-- Admin Security Policies (Service Role / Authenticated Only)
drop policy if exists "Authenticated admin can read security" on public.admin_security;
create policy "Authenticated admin can read security"
  on public.admin_security for select
  to authenticated
  using (true);

-- ============================================================================
-- SUPABASE STORAGE BUCKET FOR PORTFOLIO ARTWORK
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('ilenior-portfolio', 'ilenior-portfolio', true)
on conflict (id) do nothing;

drop policy if exists "Public can view portfolio images" on storage.objects;
create policy "Public can view portfolio images"
  on storage.objects for select
  using (bucket_id = 'ilenior-portfolio');

drop policy if exists "Authenticated admin can upload portfolio images" on storage.objects;
create policy "Authenticated admin can upload portfolio images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'ilenior-portfolio');

drop policy if exists "Authenticated admin can delete portfolio images" on storage.objects;
create policy "Authenticated admin can delete portfolio images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'ilenior-portfolio');
