
-- Roles enum
create type public.app_role as enum ('owner', 'admin', 'accountant', 'sales', 'viewer');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  preferred_language text not null default 'pt' check (preferred_language in ('pt','en')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Companies
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tax_id text,
  address text,
  phone text,
  email text,
  logo_url text,
  currency text not null default 'AOA',
  default_vat_rate numeric(5,2) not null default 14.00,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Company members
create table public.company_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'viewer',
  created_at timestamptz not null default now(),
  unique (company_id, user_id)
);

create index on public.company_members(user_id);
create index on public.company_members(company_id);

-- Security definer helpers (avoid RLS recursion)
create or replace function public.is_company_member(_user_id uuid, _company_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.company_members
    where user_id = _user_id and company_id = _company_id
  )
$$;

create or replace function public.has_company_role(_user_id uuid, _company_id uuid, _roles public.app_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.company_members
    where user_id = _user_id and company_id = _company_id and role = any(_roles)
  )
$$;

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_companies_updated before update on public.companies
  for each row execute function public.set_updated_at();

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Auto-add creator as owner when a company is created
create or replace function public.handle_new_company()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.company_members (company_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger on_company_created
  after insert on public.companies
  for each row execute function public.handle_new_company();

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;

-- Profiles policies
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

-- Companies policies
create policy "companies_select_members" on public.companies
  for select to authenticated
  using (public.is_company_member(auth.uid(), id));

create policy "companies_insert_self" on public.companies
  for insert to authenticated
  with check (auth.uid() = created_by);

create policy "companies_update_admins" on public.companies
  for update to authenticated
  using (public.has_company_role(auth.uid(), id, array['owner','admin']::public.app_role[]));

create policy "companies_delete_owner" on public.companies
  for delete to authenticated
  using (public.has_company_role(auth.uid(), id, array['owner']::public.app_role[]));

-- Company members policies
create policy "members_select_own_companies" on public.company_members
  for select to authenticated
  using (public.is_company_member(auth.uid(), company_id));

create policy "members_insert_admins" on public.company_members
  for insert to authenticated
  with check (public.has_company_role(auth.uid(), company_id, array['owner','admin']::public.app_role[]));

create policy "members_update_admins" on public.company_members
  for update to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin']::public.app_role[]));

create policy "members_delete_admins" on public.company_members
  for delete to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin']::public.app_role[]));
