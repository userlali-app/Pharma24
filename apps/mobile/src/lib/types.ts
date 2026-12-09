export type UserRole = "customer" | "pharmacy" | "courier" | "admin";
export type PharmacyStatus = "pending" | "approved" | "rejected" | "suspended";
export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready_for_pickup"
  | "picked_up"
  | "delivered"
  | "cancelled"
  | "rejected";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  phone: string | null;
  is_approved: boolean;
  created_at: string;
}

export interface Pharmacy {
  id: string;
  owner_id: string;
  name: string;
  license_number: string;
  nipt: string | null;
  phone: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  opening_hours: string | null;
  is_open: boolean;
  delivery_fee: number;
  min_order: number;
  logo_url: string | null;
  status: PharmacyStatus;
  rejection_reason: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  sort_order: number;
}

export interface Product {
  id: string;
  pharmacy_id: string;
  category_id: number | null;
  name: string;
  description: string | null;
  brand: string | null;
  price: number;
  stock: number;
  image_url: string | null;
  requires_prescription: boolean;
  is_active: boolean;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: string;
  code: string;
  customer_id: string;
  pharmacy_id: string;
  courier_id: string | null;
  status: OrderStatus;
  payment_method: "cash";
  subtotal: number;
  delivery_fee: number;
  total: number;
  delivery_address: string;
  delivery_lat: number | null;
  delivery_lng: number | null;
  customer_phone: string;
  notes: string | null;
  rejection_reason: string | null;
  created_at: string;
  accepted_at: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
}

export type OrderWithItems = Order & {
  order_items: OrderItem[];
  pharmacies?: Pick<Pharmacy, "name"> | null;
};
