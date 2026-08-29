// supabase/migrations/0001_init.sql に対応する型定義。
// `npx supabase gen types typescript` で自動生成したものに差し替えても良い。

export type ReservationStatus = 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type PaymentMethod = 'cash' | 'credit_card' | 'e_money' | 'other';
export type DiscountType = 'amount' | 'percent';
export type MovementType = 'in' | 'out' | 'adjust';
export type SaleItemType = 'menu' | 'product' | 'ticket' | 'other';
export type SnsPlatform = 'instagram' | 'line' | 'twitter' | 'other';
export type SnsPostStatus = 'draft' | 'scheduled' | 'posted' | 'failed';

export interface Salon {
  id: string;
  name: string;
  created_at: string;
}

export interface Staff {
  id: string;
  salon_id: string;
  user_id: string;
  name: string;
  role: 'owner' | 'staff';
  email: string | null;
  active: boolean;
  created_at: string;
}

export interface MembershipRank {
  id: string;
  salon_id: string;
  name: string;
  min_points: number;
  discount_rate: number;
  sort_order: number;
  created_at: string;
}

export interface Customer {
  id: string;
  salon_id: string;
  name: string;
  name_kana: string | null;
  phone: string | null;
  email: string | null;
  birthday: string | null;
  gender: string | null;
  rank_id: string | null;
  points: number;
  allergy_info: string | null;
  notes: string | null;
  referral_source: string | null;
  last_visit_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Menu {
  id: string;
  salon_id: string;
  name: string;
  category: string | null;
  price: number;
  duration_min: number;
  recommended_cycle_days: number | null;
  active: boolean;
  created_at: string;
}

export interface Reservation {
  id: string;
  salon_id: string;
  customer_id: string;
  staff_id: string | null;
  menu_id: string | null;
  start_at: string;
  end_at: string;
  status: ReservationStatus;
  notes: string | null;
  created_at: string;
}

export interface TreatmentPhoto {
  url: string;
  caption?: string;
  taken_at?: string;
}

export interface TreatmentRecord {
  id: string;
  salon_id: string;
  customer_id: string;
  reservation_id: string | null;
  staff_id: string | null;
  menu_id: string | null;
  treatment_date: string;
  notes: string | null;
  photos: TreatmentPhoto[];
  created_at: string;
}

export interface Product {
  id: string;
  salon_id: string;
  name: string;
  category: string | null;
  unit: string;
  stock_qty: number;
  reorder_threshold: number;
  cost_per_unit: number;
  active: boolean;
  created_at: string;
}

export interface ProductUsageLog {
  id: string;
  salon_id: string;
  product_id: string;
  treatment_record_id: string | null;
  staff_id: string | null;
  quantity_used: number;
  used_at: string;
}

export interface StockMovement {
  id: string;
  salon_id: string;
  product_id: string;
  movement_type: MovementType;
  quantity: number;
  note: string | null;
  created_at: string;
}

export interface TicketPlan {
  id: string;
  salon_id: string;
  name: string;
  menu_id: string | null;
  total_count: number;
  price: number;
  valid_days: number | null;
  active: boolean;
  created_at: string;
}

export interface CustomerTicket {
  id: string;
  salon_id: string;
  customer_id: string;
  ticket_plan_id: string;
  remaining_count: number;
  purchased_at: string;
  expires_at: string | null;
}

export interface TicketUsageLog {
  id: string;
  salon_id: string;
  customer_ticket_id: string;
  sale_id: string | null;
  used_count: number;
  used_at: string;
}

export interface Coupon {
  id: string;
  salon_id: string;
  code: string;
  name: string;
  discount_type: DiscountType;
  discount_value: number;
  valid_from: string | null;
  valid_to: string | null;
  usage_limit: number | null;
  used_count: number;
  active: boolean;
  created_at: string;
}

export interface Sale {
  id: string;
  salon_id: string;
  customer_id: string | null;
  reservation_id: string | null;
  staff_id: string | null;
  sale_date: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  payment_method: PaymentMethod;
  points_earned: number;
  points_used: number;
  coupon_id: string | null;
  created_at: string;
}

export interface SaleItem {
  id: string;
  salon_id: string;
  sale_id: string;
  item_type: SaleItemType;
  reference_id: string | null;
  name: string;
  unit_price: number;
  quantity: number;
  amount: number;
}

export interface PointTransaction {
  id: string;
  salon_id: string;
  customer_id: string;
  sale_id: string | null;
  points_change: number;
  reason: string | null;
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  salon_id: string;
  name: string;
  tax_category: string | null;
  sort_order: number;
}

export interface Expense {
  id: string;
  salon_id: string;
  expense_date: string;
  category_id: string | null;
  amount: number;
  vendor: string | null;
  memo: string | null;
  receipt_image_url: string | null;
  created_at: string;
}

export interface SnsPost {
  id: string;
  salon_id: string;
  platform: SnsPlatform;
  content: string;
  image_url: string | null;
  scheduled_at: string | null;
  posted_at: string | null;
  status: SnsPostStatus;
  created_by: string | null;
  created_at: string;
}

// supabase-js の型引数として使う簡易 Database 型。
// 厳密な Row/Insert/Update 分離が必要になったら `supabase gen types` に置き換える。
type TableDef<T> = { Row: T; Insert: Partial<T>; Update: Partial<T> };

export interface Database {
  public: {
    Tables: {
      salons: TableDef<Salon>;
      staff: TableDef<Staff>;
      membership_ranks: TableDef<MembershipRank>;
      customers: TableDef<Customer>;
      menus: TableDef<Menu>;
      reservations: TableDef<Reservation>;
      treatment_records: TableDef<TreatmentRecord>;
      products: TableDef<Product>;
      product_usage_logs: TableDef<ProductUsageLog>;
      stock_movements: TableDef<StockMovement>;
      ticket_plans: TableDef<TicketPlan>;
      customer_tickets: TableDef<CustomerTicket>;
      ticket_usage_logs: TableDef<TicketUsageLog>;
      coupons: TableDef<Coupon>;
      sales: TableDef<Sale>;
      sale_items: TableDef<SaleItem>;
      point_transactions: TableDef<PointTransaction>;
      expense_categories: TableDef<ExpenseCategory>;
      expenses: TableDef<Expense>;
      sns_posts: TableDef<SnsPost>;
    };
  };
}
