
-- ============ CUSTOMERS ============
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  tax_id text,
  email text,
  phone text,
  address text,
  city text,
  country text default 'Angola',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_customers_company on public.customers(company_id);
alter table public.customers enable row level security;

create policy "customers_select" on public.customers for select to authenticated
  using (public.is_company_member(auth.uid(), company_id));
create policy "customers_insert" on public.customers for insert to authenticated
  with check (public.has_company_role(auth.uid(), company_id, array['owner','admin','accountant','sales']::app_role[]));
create policy "customers_update" on public.customers for update to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin','accountant','sales']::app_role[]));
create policy "customers_delete" on public.customers for delete to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin']::app_role[]));

create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- ============ PRODUCTS ============
create table public.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  sku text,
  name text not null,
  description text,
  unit text not null default 'un',
  price numeric(14,2) not null default 0,
  vat_rate numeric(5,2) not null default 14.00,
  is_service boolean not null default false,
  track_stock boolean not null default true,
  stock_quantity numeric(14,3) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_products_company on public.products(company_id);
create unique index idx_products_sku_company on public.products(company_id, sku) where sku is not null;
alter table public.products enable row level security;

create policy "products_select" on public.products for select to authenticated
  using (public.is_company_member(auth.uid(), company_id));
create policy "products_insert" on public.products for insert to authenticated
  with check (public.has_company_role(auth.uid(), company_id, array['owner','admin','accountant','sales']::app_role[]));
create policy "products_update" on public.products for update to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin','accountant','sales']::app_role[]));
create policy "products_delete" on public.products for delete to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin']::app_role[]));

create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- ============ STOCK MOVEMENTS ============
create type public.stock_movement_type as enum ('in','out','adjustment');

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  movement_type public.stock_movement_type not null,
  quantity numeric(14,3) not null,
  reference text,
  notes text,
  created_by uuid not null,
  created_at timestamptz not null default now()
);
create index idx_stock_company on public.stock_movements(company_id);
create index idx_stock_product on public.stock_movements(product_id);
alter table public.stock_movements enable row level security;

create policy "stock_select" on public.stock_movements for select to authenticated
  using (public.is_company_member(auth.uid(), company_id));
create policy "stock_insert" on public.stock_movements for insert to authenticated
  with check (public.has_company_role(auth.uid(), company_id, array['owner','admin','accountant','sales']::app_role[]) and created_by = auth.uid());
create policy "stock_delete" on public.stock_movements for delete to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin']::app_role[]));

-- ============ INVOICE COUNTERS (numeração sequencial) ============
create type public.invoice_type as enum ('FT','FR','PF','NC');
create type public.invoice_status as enum ('draft','issued','paid','cancelled');

create table public.invoice_counters (
  company_id uuid not null references public.companies(id) on delete cascade,
  doc_type public.invoice_type not null,
  year int not null,
  last_number int not null default 0,
  primary key (company_id, doc_type, year)
);
alter table public.invoice_counters enable row level security;
create policy "counters_select" on public.invoice_counters for select to authenticated
  using (public.is_company_member(auth.uid(), company_id));

-- ============ INVOICES ============
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete restrict,
  doc_type public.invoice_type not null default 'FT',
  doc_number text,
  status public.invoice_status not null default 'draft',
  issue_date date not null default current_date,
  due_date date,
  currency text not null default 'AOA',
  subtotal numeric(14,2) not null default 0,
  vat_total numeric(14,2) not null default 0,
  discount_total numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  notes text,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_invoices_company on public.invoices(company_id);
create index idx_invoices_customer on public.invoices(customer_id);
create unique index idx_invoices_docnum on public.invoices(company_id, doc_type, doc_number) where doc_number is not null;
alter table public.invoices enable row level security;

create policy "invoices_select" on public.invoices for select to authenticated
  using (public.is_company_member(auth.uid(), company_id));
create policy "invoices_insert" on public.invoices for insert to authenticated
  with check (public.has_company_role(auth.uid(), company_id, array['owner','admin','accountant','sales']::app_role[]) and created_by = auth.uid());
create policy "invoices_update" on public.invoices for update to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin','accountant','sales']::app_role[]));
create policy "invoices_delete" on public.invoices for delete to authenticated
  using (public.has_company_role(auth.uid(), company_id, array['owner','admin']::app_role[]));

create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- ============ INVOICE ITEMS ============
create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  description text not null,
  quantity numeric(14,3) not null default 1,
  unit_price numeric(14,2) not null default 0,
  vat_rate numeric(5,2) not null default 14.00,
  discount_pct numeric(5,2) not null default 0,
  line_subtotal numeric(14,2) not null default 0,
  line_vat numeric(14,2) not null default 0,
  line_total numeric(14,2) not null default 0,
  position int not null default 0
);
create index idx_items_invoice on public.invoice_items(invoice_id);
alter table public.invoice_items enable row level security;

create policy "items_select" on public.invoice_items for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id and public.is_company_member(auth.uid(), i.company_id)));
create policy "items_insert" on public.invoice_items for insert to authenticated
  with check (exists (select 1 from public.invoices i where i.id = invoice_id and public.has_company_role(auth.uid(), i.company_id, array['owner','admin','accountant','sales']::app_role[])));
create policy "items_update" on public.invoice_items for update to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id and public.has_company_role(auth.uid(), i.company_id, array['owner','admin','accountant','sales']::app_role[])));
create policy "items_delete" on public.invoice_items for delete to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id and public.has_company_role(auth.uid(), i.company_id, array['owner','admin','accountant','sales']::app_role[])));

-- ============ Função: gerar número sequencial ============
create or replace function public.next_invoice_number(_company_id uuid, _doc_type public.invoice_type, _year int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  next_no int;
begin
  insert into public.invoice_counters (company_id, doc_type, year, last_number)
  values (_company_id, _doc_type, _year, 1)
  on conflict (company_id, doc_type, year)
  do update set last_number = invoice_counters.last_number + 1
  returning last_number into next_no;
  return next_no;
end;
$$;

-- ============ Trigger: ao mudar status para 'issued', gerar número e abater stock ============
create or replace function public.on_invoice_issue()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_no int;
  v_year int;
  v_prefix text;
  item record;
begin
  if NEW.status = 'issued' and (OLD.status is distinct from 'issued') and NEW.doc_number is null then
    v_year := extract(year from NEW.issue_date)::int;
    v_no := public.next_invoice_number(NEW.company_id, NEW.doc_type, v_year);
    v_prefix := NEW.doc_type::text;
    NEW.doc_number := v_prefix || ' ' || v_year || '/' || lpad(v_no::text, 5, '0');

    -- abater stock
    for item in
      select ii.product_id, ii.quantity
      from public.invoice_items ii
      where ii.invoice_id = NEW.id and ii.product_id is not null
    loop
      update public.products
        set stock_quantity = stock_quantity - item.quantity
        where id = item.product_id and track_stock = true and is_service = false;

      insert into public.stock_movements (company_id, product_id, movement_type, quantity, reference, created_by)
      values (NEW.company_id, item.product_id, 'out', item.quantity, 'Fatura ' || NEW.doc_number, NEW.created_by);
    end loop;
  end if;
  return NEW;
end;
$$;

create trigger invoice_issue_trigger
  before update on public.invoices
  for each row execute function public.on_invoice_issue();
