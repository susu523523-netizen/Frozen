-- 냉동야채 수입 자동 발주 관리 시스템 (PRD v3.0)
-- Supabase / PostgreSQL Schema

create extension if not exists "pgcrypto";

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  product_code text unique not null,
  name text not null,
  specification text not null default '',
  origin_country text not null,
  region text not null check (region in ('유럽', '베트남', '기타')),
  inventory_unit text not null default 'EA',
  management_unit text not null default 'EA',
  kg_per_unit numeric(12, 4) not null default 1,
  unit_conversion_verified boolean not null default false,
  monthly_avg_sales_qty numeric(14, 4),
  monthly_avg_sales_mt numeric(14, 4),
  sales_match_status text not null default '판매자료 없음',
  sales_file_spec text,
  safety_stock_mt numeric(14, 4) generated always as (coalesce(monthly_avg_sales_mt, 0) * 1) stored,
  safety_stock_override_mt numeric(14, 4),
  lead_time_days_override integer,
  container_capacity_mt numeric(10, 2) not null default 21,
  moq_mt numeric(10, 2),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  supplier_name text not null,
  country text not null,
  region text not null check (region in ('유럽', '베트남', '기타')),
  lead_time_days integer,
  container_capacity_mt numeric(10, 2) not null default 21,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists supplier_products (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete cascade,
  moq_mt numeric(10, 2),
  container_capacity_mt numeric(10, 2) not null default 21,
  preferred_supplier boolean not null default false,
  unique (product_id, supplier_id)
);

create table if not exists inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  as_of_date date not null default '2026-12-17',
  on_hand_qty numeric(14, 4) not null default 0,
  on_hand_mt numeric(14, 4) not null default 0,
  reserved_qty numeric(14, 4) not null default 0,
  was_blank_initialized boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (product_id)
);

create table if not exists monthly_sales (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references products(id) on delete set null,
  product_name text not null,
  sales_spec text not null default '',
  avg_period text not null default '최근 3개월 평균',
  monthly_avg_sales_qty numeric(14, 4) not null default 0,
  sales_unit text not null default 'EA',
  monthly_avg_sales_mt numeric(14, 4),
  match_status text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists purchase_orders (
  id uuid primary key default gen_random_uuid(),
  po_number text unique not null,
  product_id uuid not null references products(id) on delete restrict,
  supplier_id uuid not null references suppliers(id) on delete restrict,
  order_date date not null,
  quantity_mt numeric(14, 4) not null check (quantity_mt > 0),
  received_qty_mt numeric(14, 4) not null default 0 check (received_qty_mt >= 0),
  expected_arrival_date date not null,
  status text not null check (status in ('Draft', 'Confirmed', 'In Production', 'Shipped', 'Partial', 'Received', 'Cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists purchase_order_receipts (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders(id) on delete cascade,
  receipt_date date not null,
  received_qty_mt numeric(14, 4) not null check (received_qty_mt > 0),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  adjustment_date date not null,
  quantity_qty numeric(14, 4) not null default 0,
  quantity_mt numeric(14, 4) not null default 0,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists calculation_snapshots (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  calculated_at timestamptz not null default now(),
  average_sales numeric(14, 6),
  reorder_point numeric(14, 4),
  target_stock numeric(14, 4),
  recommended_qty numeric(14, 4),
  warnings jsonb not null default '[]'::jsonb
);
