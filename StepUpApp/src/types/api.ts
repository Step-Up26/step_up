export type UserRole = 'customer' | 'admin' | 'staff';

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string | null;
  role: UserRole;
  avatar_url?: string | null;
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image_url?: string | null;
  product_count?: string | number;
}

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  color_hex?: string | null;
  stock_qty: number;
  sku?: string | null;
  price_adj?: string | number;
}

export interface ProductImage {
  id: string;
  url: string;
  alt_text?: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface Review {
  id: string;
  rating: number;
  title?: string | null;
  body?: string | null;
  created_at: string;
  user_name: string;
}

export interface PriceDisclosure {
  prior_30_day_lowest_price: number | null;
  discount_comparison_eligible: boolean;
  history_complete: boolean;
  period_days: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  short_description?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  category_slug?: string | null;
  brand?: string | null;
  base_price: string | number;
  sale_price?: string | number | null;
  material?: string | null;
  care_instructions?: string | null;
  is_active: boolean;
  is_featured?: boolean;
  is_new_arrival?: boolean;
  is_bestseller?: boolean;
  tags?: string[] | null;
  avg_rating?: string | number;
  review_count?: number;
  primary_image?: string | null;
  images?: ProductImage[] | null;
  variants?: ProductVariant[] | null;
  reviews?: Review[] | null;
  price_disclosure?: PriceDisclosure;
  declarations_verified?: boolean;
  generic_product_name?: string | null;
  manufacturer_name?: string | null;
  packer_name?: string | null;
  importer_name?: string | null;
  country_of_origin?: string | null;
  consumer_care_details?: string | null;
  mrp_inr?: string | number | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface CartItem {
  id: string;
  quantity: number;
  variant_id: string;
  product_id: string;
  name: string;
  slug: string;
  is_active: boolean;
  unit_price: string | number;
  size: string;
  color: string;
  color_hex?: string | null;
  stock_qty: number;
  image_url?: string | null;
}

export interface AppliedCoupon {
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: string | number;
  discount_amount: number;
  cart_subtotal: number;
  min_order_amount: string | number;
  description?: string | null;
}

export interface Address {
  id?: string;
  label?: string;
  full_name: string;
  email?: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default?: boolean;
}

export interface LegalPolicyIndexItem {
  slug: 'privacy' | 'terms' | 'shipping' | 'returns';
  title: string;
  content_hash: string;
}

export interface PolicyAcceptancePayload {
  slug: LegalPolicyIndexItem['slug'];
  content_hash: string;
}

export interface PaymentStatus {
  provider: string;
  available: boolean;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'delivery_failed'
  | 'return_to_origin'
  | 'cancelled'
  | 'returned'
  | 'refunded';

export type PaymentStatusValue =
  | 'pending'
  | 'paid'
  | 'partially_refunded'
  | 'failed'
  | 'refunded';

export interface OrderItem {
  id: string;
  product_name: string;
  size: string;
  color: string;
  quantity: number;
  unit_price: string | number;
  total_price?: string | number;
  image_url?: string | null;
}

export interface OrderStatusHistoryEvent {
  status: string;
  note?: string | null;
  created_at: string;
}

export interface ReturnRequest {
  id: string;
  reason: string;
  status: 'requested' | 'approved' | 'received' | 'rejected';
  request_type: 'standard' | 'defective' | 'damaged' | 'incorrect' | 'misdescribed';
  admin_note?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface RefundSummary {
  refunded_paise: string | number;
  refunds: Array<{
    amount_paise: string | number;
    currency: string;
    confirmed_at: string;
  }>;
}

export interface Order {
  id: string;
  order_number: string;
  status: OrderStatus;
  subtotal: string | number;
  discount_amount: string | number;
  shipping_amount: string | number;
  tax_amount: string | number;
  total_amount: string | number;
  shipping_address: Address;
  billing_address?: Address | null;
  payment_status: PaymentStatusValue;
  payment_method?: string | null;
  tracking_carrier?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  delivered_at?: string | null;
  created_at: string;
  items?: OrderItem[] | null;
  history?: OrderStatusHistoryEvent[] | null;
  return_request?: ReturnRequest | null;
  refund_summary?: RefundSummary | null;
}

export interface WishlistItem {
  id: string;
  created_at: string;
  product_id: string;
  name: string;
  slug: string;
  price: string | number;
  avg_rating?: string | number;
  image_url?: string | null;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  pagination?: Pagination;
}
