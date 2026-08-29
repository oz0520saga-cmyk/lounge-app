-- ============================================================================
-- サロン管理アプリ 初期スキーマ
-- 対象: ネイリスト・美容師向けの 顧客管理 / 予約 / 会計 / 会員ランク・ポイント /
--      回数券 / クーポン / 薬剤消耗品在庫 / 経費管理 / SNS投稿予約
-- 想定: 1つの salons レコード = 1店舗。複数店舗展開にも対応できるようテーブルは
--      すべて salon_id で分離し、RLSで自店舗のスタッフのみアクセス可能にする。
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 共通: updated_at 自動更新トリガー
-- ---------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ---------------------------------------------------------------------------
-- salons / staff: 店舗とスタッフアカウント
-- ---------------------------------------------------------------------------
create table salons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table staff (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  role text not null default 'staff' check (role in ('owner', 'staff')),
  email text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, user_id)
);

-- 現在ログイン中ユーザーが所属する salon_id 一覧（RLSポリシーで使い回す）
create or replace function auth_salon_ids()
returns setof uuid as $$
  select salon_id from staff where user_id = auth.uid() and active = true;
$$ language sql stable security definer set search_path = public;

-- ---------------------------------------------------------------------------
-- membership_ranks: 会員ランク
-- ---------------------------------------------------------------------------
create table membership_ranks (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  name text not null,
  min_points integer not null default 0,
  discount_rate numeric(5, 2) not null default 0, -- 0-100 (%)
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- customers: 顧客（カルテ）
-- ---------------------------------------------------------------------------
create table customers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  name text not null,
  name_kana text,
  phone text,
  email text,
  birthday date,
  gender text,
  rank_id uuid references membership_ranks(id) on delete set null,
  points integer not null default 0,
  allergy_info text,
  notes text,
  referral_source text,
  last_visit_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger customers_set_updated_at before update on customers
  for each row execute function set_updated_at();
create index customers_salon_idx on customers(salon_id);

-- ---------------------------------------------------------------------------
-- menus: 施術メニュー（来店サイクル提案に使う recommended_cycle_days を含む）
-- ---------------------------------------------------------------------------
create table menus (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  name text not null,
  category text,
  price integer not null default 0,
  duration_min integer not null default 60,
  recommended_cycle_days integer, -- 例: カラーなら35日、ネイルなら28日
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- reservations: 予約
-- ---------------------------------------------------------------------------
create table reservations (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  staff_id uuid references staff(id) on delete set null,
  menu_id uuid references menus(id) on delete set null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'confirmed'
    check (status in ('confirmed', 'completed', 'cancelled', 'no_show')),
  notes text,
  created_at timestamptz not null default now()
);
create index reservations_salon_start_idx on reservations(salon_id, start_at);
create index reservations_customer_idx on reservations(customer_id);

-- ---------------------------------------------------------------------------
-- treatment_records: 施術記録（カルテ本体。写真・使用薬剤を記録）
-- ---------------------------------------------------------------------------
create table treatment_records (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  reservation_id uuid references reservations(id) on delete set null,
  staff_id uuid references staff(id) on delete set null,
  menu_id uuid references menus(id) on delete set null,
  treatment_date date not null default current_date,
  notes text,
  photos jsonb not null default '[]'::jsonb, -- [{ url, caption, taken_at }]
  created_at timestamptz not null default now()
);
create index treatment_records_customer_idx on treatment_records(customer_id, treatment_date desc);

-- ---------------------------------------------------------------------------
-- products / 在庫管理（薬剤・消耗品）
-- ---------------------------------------------------------------------------
create table products (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  name text not null,
  category text, -- 例: カラー剤, パーマ液, ジェル, 消耗品
  unit text not null default '個',
  stock_qty numeric(10, 2) not null default 0,
  reorder_threshold numeric(10, 2) not null default 0,
  cost_per_unit numeric(10, 2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table product_usage_logs (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  treatment_record_id uuid references treatment_records(id) on delete set null,
  staff_id uuid references staff(id) on delete set null,
  quantity_used numeric(10, 2) not null,
  used_at timestamptz not null default now()
);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  movement_type text not null check (movement_type in ('in', 'out', 'adjust')),
  quantity numeric(10, 2) not null,
  note text,
  created_at timestamptz not null default now()
);

-- product_usage_logs / stock_movements の増減を products.stock_qty に反映
create or replace function apply_stock_movement()
returns trigger as $$
begin
  if TG_TABLE_NAME = 'product_usage_logs' then
    update products set stock_qty = stock_qty - new.quantity_used where id = new.product_id;
  elsif TG_TABLE_NAME = 'stock_movements' then
    if new.movement_type = 'in' then
      update products set stock_qty = stock_qty + new.quantity where id = new.product_id;
    elsif new.movement_type = 'out' then
      update products set stock_qty = stock_qty - new.quantity where id = new.product_id;
    else -- adjust: quantity は差分ではなく絶対値として設定
      update products set stock_qty = new.quantity where id = new.product_id;
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger product_usage_logs_apply after insert on product_usage_logs
  for each row execute function apply_stock_movement();
create trigger stock_movements_apply after insert on stock_movements
  for each row execute function apply_stock_movement();

-- ---------------------------------------------------------------------------
-- ticket_plans / customer_tickets: 回数券
-- ---------------------------------------------------------------------------
create table ticket_plans (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  name text not null,
  menu_id uuid references menus(id) on delete set null,
  total_count integer not null,
  price integer not null,
  valid_days integer, -- 購入日からの有効日数（null = 無期限）
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table customer_tickets (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  ticket_plan_id uuid not null references ticket_plans(id),
  remaining_count integer not null,
  purchased_at timestamptz not null default now(),
  expires_at timestamptz
);
create index customer_tickets_customer_idx on customer_tickets(customer_id);

create table ticket_usage_logs (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  customer_ticket_id uuid not null references customer_tickets(id) on delete cascade,
  sale_id uuid, -- sales テーブル作成後に外部キーを追加
  used_count integer not null default 1,
  used_at timestamptz not null default now()
);

create or replace function apply_ticket_usage()
returns trigger as $$
begin
  update customer_tickets
    set remaining_count = remaining_count - new.used_count
    where id = new.customer_ticket_id;
  return new;
end;
$$ language plpgsql;

create trigger ticket_usage_logs_apply after insert on ticket_usage_logs
  for each row execute function apply_ticket_usage();

-- ---------------------------------------------------------------------------
-- coupons: クーポン
-- ---------------------------------------------------------------------------
create table coupons (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  code text not null,
  name text not null,
  discount_type text not null check (discount_type in ('amount', 'percent')),
  discount_value numeric(10, 2) not null,
  valid_from date,
  valid_to date,
  usage_limit integer, -- null = 無制限
  used_count integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, code)
);

-- ---------------------------------------------------------------------------
-- sales / sale_items: 会計
-- ---------------------------------------------------------------------------
create table sales (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  reservation_id uuid references reservations(id) on delete set null,
  staff_id uuid references staff(id) on delete set null,
  sale_date date not null default current_date,
  subtotal integer not null default 0,
  discount_amount integer not null default 0,
  tax_amount integer not null default 0,
  total_amount integer not null default 0,
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'credit_card', 'e_money', 'other')),
  points_earned integer not null default 0,
  points_used integer not null default 0,
  coupon_id uuid references coupons(id) on delete set null,
  created_at timestamptz not null default now()
);
create index sales_salon_date_idx on sales(salon_id, sale_date desc);
create index sales_customer_idx on sales(customer_id);

alter table ticket_usage_logs
  add constraint ticket_usage_logs_sale_fk foreign key (sale_id) references sales(id) on delete set null;

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  sale_id uuid not null references sales(id) on delete cascade,
  item_type text not null check (item_type in ('menu', 'product', 'ticket', 'other')),
  reference_id uuid, -- menus.id / products.id / ticket_plans.id
  name text not null,
  unit_price integer not null default 0,
  quantity integer not null default 1,
  amount integer not null default 0
);

-- ---------------------------------------------------------------------------
-- point_transactions: ポイント履歴
-- ---------------------------------------------------------------------------
create table point_transactions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  sale_id uuid references sales(id) on delete set null,
  points_change integer not null,
  reason text,
  created_at timestamptz not null default now()
);

create or replace function apply_point_transaction()
returns trigger as $$
begin
  update customers set points = points + new.points_change where id = new.customer_id;
  return new;
end;
$$ language plpgsql;

create trigger point_transactions_apply after insert on point_transactions
  for each row execute function apply_point_transaction();

-- 会計確定時に売上に応じてポイント履歴・会員ランクを自動処理したい場合は
-- アプリ側（sales insert 後）で point_transactions への insert を行う運用とする。

-- ---------------------------------------------------------------------------
-- expense_categories / expenses: 経費管理・簡易帳簿
-- ---------------------------------------------------------------------------
create table expense_categories (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  name text not null,
  tax_category text, -- freee/マネーフォワード科目名との対応付け用
  sort_order integer not null default 0
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  expense_date date not null default current_date,
  category_id uuid references expense_categories(id) on delete set null,
  amount integer not null,
  vendor text,
  memo text,
  receipt_image_url text,
  created_at timestamptz not null default now()
);
create index expenses_salon_date_idx on expenses(salon_id, expense_date desc);

-- ---------------------------------------------------------------------------
-- sns_posts: SNS投稿の下書き・予約管理
-- 実際の自動投稿（Instagram Graph API / LINE公式アカウント等）は
-- 別途トークン設定が必要なため、このテーブルは投稿内容の管理までを担う。
-- ---------------------------------------------------------------------------
create table sns_posts (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  platform text not null check (platform in ('instagram', 'line', 'twitter', 'other')),
  content text not null,
  image_url text,
  scheduled_at timestamptz,
  posted_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'posted', 'failed')),
  created_by uuid references staff(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security: 全テーブルで自店舗（auth_salon_ids()）のスタッフのみ許可
-- ============================================================================
do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'salons', 'staff', 'membership_ranks', 'customers', 'menus', 'reservations',
      'treatment_records', 'products', 'product_usage_logs', 'stock_movements',
      'ticket_plans', 'customer_tickets', 'ticket_usage_logs', 'coupons',
      'sales', 'sale_items', 'point_transactions', 'expense_categories',
      'expenses', 'sns_posts'
    ])
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- salons は自分が所属する salon のみ参照可
create policy salons_select on salons for select using (id in (select auth_salon_ids()));
create policy salons_update on salons for update using (id in (select auth_salon_ids()));

-- staff は自店舗スタッフの一覧を参照可、自分自身のレコードのみ更新可
create policy staff_select on staff for select using (salon_id in (select auth_salon_ids()));
create policy staff_insert on staff for insert with check (salon_id in (select auth_salon_ids()));
create policy staff_update on staff for update using (user_id = auth.uid());

-- その他の salon_id を持つ業務テーブルは自店舗スタッフに全操作を許可
do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'membership_ranks', 'customers', 'menus', 'reservations',
      'treatment_records', 'products', 'product_usage_logs', 'stock_movements',
      'ticket_plans', 'customer_tickets', 'ticket_usage_logs', 'coupons',
      'sales', 'sale_items', 'point_transactions', 'expense_categories',
      'expenses', 'sns_posts'
    ])
  loop
    execute format(
      'create policy %I_all on %I for all using (salon_id in (select auth_salon_ids())) with check (salon_id in (select auth_salon_ids()))',
      t, t
    );
  end loop;
end $$;
