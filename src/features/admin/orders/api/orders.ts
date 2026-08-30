import { z } from "zod";
import type {
  FulfillmentStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/shared/lib/order-status";
import { createClient } from "@/shared/lib/supabase/server";

/** Admin order reads. Staff RLS applies; every response is zod-parsed. */

export const ORDER_PAGE_SIZE = 25;

export interface OrderListItem {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  isWhatsapp: boolean;
  governorateEn: string;
  governorateAr: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  totalEgp: number;
  itemCount: number;
  createdAt: string;
}

export interface OrderFilters {
  q?: string;
  payment?: PaymentStatus | "all";
  fulfillment?: FulfillmentStatus | "all";
  page?: number;
}

const listRow = z.object({
  id: z.string(),
  order_number: z.string(),
  customer_name: z.string(),
  phone: z.string(),
  is_whatsapp: z.boolean(),
  payment_method: z.enum(["cod", "instapay"]),
  payment_status: z.enum(["unpaid", "proof_submitted", "verified", "rejected"]),
  fulfillment_status: z.enum([
    "new",
    "confirmed",
    "packed",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
  ]),
  total_egp: z.number(),
  created_at: z.string(),
  zone: z.object({ name_en: z.string(), name_ar: z.string() }),
  items: z.array(z.object({ count: z.number() })),
});

export async function listOrders(
  filters: OrderFilters,
): Promise<{
  orders: OrderListItem[];
  total: number;
  page: number;
  pages: number;
}> {
  const supabase = await createClient();
  const page = Math.max(1, filters.page ?? 1);
  let query = supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, phone, is_whatsapp, payment_method, payment_status, fulfillment_status, total_egp, created_at, zone:shipping_zones (name_en, name_ar), items:order_items (count)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range((page - 1) * ORDER_PAGE_SIZE, page * ORDER_PAGE_SIZE - 1);

  if (filters.payment && filters.payment !== "all") {
    query = query.eq("payment_status", filters.payment);
  }
  if (filters.fulfillment && filters.fulfillment !== "all") {
    query = query.eq("fulfillment_status", filters.fulfillment);
  }
  if (filters.q && filters.q.trim()) {
    const q = filters.q.trim().replace(/[%,]/g, "");
    query = query.or(
      `order_number.ilike.%${q}%,customer_name.ilike.%${q}%,phone.ilike.%${q}%`,
    );
  }

  const { data, error, count } = await query;
  if (error) throw new Error(`orders: ${error.message}`);
  const total = count ?? 0;
  return {
    page,
    total,
    pages: Math.max(1, Math.ceil(total / ORDER_PAGE_SIZE)),
    orders: z
      .array(listRow)
      .parse(data)
      .map((r) => ({
        id: r.id,
        orderNumber: r.order_number,
        customerName: r.customer_name,
        phone: r.phone,
        isWhatsapp: r.is_whatsapp,
        governorateEn: r.zone.name_en,
        governorateAr: r.zone.name_ar,
        paymentMethod: r.payment_method,
        paymentStatus: r.payment_status,
        fulfillmentStatus: r.fulfillment_status,
        totalEgp: r.total_egp,
        itemCount: r.items[0]?.count ?? 0,
        createdAt: r.created_at,
      })),
  };
}

/** Board view: the open pipeline grouped by fulfillment status (no pagination — open orders only). */
export async function listOpenOrdersForBoard(): Promise<OrderListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, phone, is_whatsapp, payment_method, payment_status, fulfillment_status, total_egp, created_at, zone:shipping_zones (name_en, name_ar), items:order_items (count)",
    )
    .in("fulfillment_status", ["new", "confirmed", "packed", "shipped"])
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw new Error(`board: ${error.message}`);
  return z
    .array(listRow)
    .parse(data)
    .map((r) => ({
      id: r.id,
      orderNumber: r.order_number,
      customerName: r.customer_name,
      phone: r.phone,
      isWhatsapp: r.is_whatsapp,
      governorateEn: r.zone.name_en,
      governorateAr: r.zone.name_ar,
      paymentMethod: r.payment_method,
      paymentStatus: r.payment_status,
      fulfillmentStatus: r.fulfillment_status,
      totalEgp: r.total_egp,
      itemCount: r.items[0]?.count ?? 0,
      createdAt: r.created_at,
    }));
}

export interface OrderDetail extends OrderListItem {
  area: string | null;
  address: string;
  note: string | null;
  subtotalEgp: number;
  discountEgp: number;
  shippingFeeEgp: number;
  codFeeEgp: number;
  items: {
    id: string;
    productNameEn: string;
    productNameAr: string | null;
    brandName: string | null;
    variantLabelEn: string;
    variantLabelAr: string | null;
    imagePath: string | null;
    unitPriceEgp: number;
    quantity: number;
    lineTotalEgp: number;
  }[];
  proofs: {
    id: string;
    storagePath: string;
    signedUrl: string | null;
    senderReference: string | null;
    submittedAt: string;
    reviewedAt: string | null;
    reviewNote: string | null;
  }[];
  events: {
    id: string;
    event: string;
    fromStatus: string | null;
    toStatus: string | null;
    note: string | null;
    createdAt: string;
    actor: string | null;
  }[];
  /** Other orders from the same phone whose payment was rejected (fraud signal, §7.4). */
  rejectedFromSamePhone: number;
}

const detailRow = listRow.extend({
  area: z.string().nullable(),
  address: z.string(),
  note: z.string().nullable(),
  subtotal_egp: z.number(),
  discount_egp: z.number(),
  shipping_fee_egp: z.number(),
  cod_fee_egp: z.number(),
  order_items: z.array(
    z.object({
      id: z.string(),
      product_name_en: z.string(),
      product_name_ar: z.string().nullable(),
      brand_name: z.string().nullable(),
      variant_label_en: z.string(),
      variant_label_ar: z.string().nullable(),
      image_path: z.string().nullable(),
      unit_price_egp: z.number(),
      quantity: z.number(),
      line_total_egp: z.number(),
    }),
  ),
  payment_proofs: z.array(
    z.object({
      id: z.string(),
      storage_path: z.string(),
      sender_reference: z.string().nullable(),
      submitted_at: z.string(),
      reviewed_at: z.string().nullable(),
      review_note: z.string().nullable(),
    }),
  ),
  order_events: z.array(
    z.object({
      id: z.string(),
      event: z.string(),
      from_status: z.string().nullable(),
      to_status: z.string().nullable(),
      note: z.string().nullable(),
      created_at: z.string(),
      actor: z.string().nullable(),
    }),
  ),
});

export async function getOrderDetail(id: string): Promise<OrderDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, phone, is_whatsapp, payment_method, payment_status, fulfillment_status, total_egp, created_at, area, address, note, subtotal_egp, discount_egp, shipping_fee_egp, cod_fee_egp, zone:shipping_zones (name_en, name_ar), items:order_items (count), order_items (id, product_name_en, product_name_ar, brand_name, variant_label_en, variant_label_ar, image_path, unit_price_egp, quantity, line_total_egp), payment_proofs (id, storage_path, sender_reference, submitted_at, reviewed_at, review_note), order_events (id, event, from_status, to_status, note, created_at, actor)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`order ${id}: ${error.message}`);
  if (!data) return null;
  const r = detailRow.parse(data);

  // Signed URLs for the private payment-proofs bucket (staff-only via storage RLS).
  const proofs = await Promise.all(
    r.payment_proofs.map(async (p) => {
      const { data: signed } = await supabase.storage
        .from("payment-proofs")
        .createSignedUrl(p.storage_path, 60 * 10);
      return {
        id: p.id,
        storagePath: p.storage_path,
        signedUrl: signed?.signedUrl ?? null,
        senderReference: p.sender_reference,
        submittedAt: p.submitted_at,
        reviewedAt: p.reviewed_at,
        reviewNote: p.review_note,
      };
    }),
  );

  const { count: rejectedCount } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("phone", r.phone)
    .eq("payment_status", "rejected")
    .neq("id", r.id);

  return {
    id: r.id,
    orderNumber: r.order_number,
    customerName: r.customer_name,
    phone: r.phone,
    isWhatsapp: r.is_whatsapp,
    governorateEn: r.zone.name_en,
    governorateAr: r.zone.name_ar,
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status,
    fulfillmentStatus: r.fulfillment_status,
    totalEgp: r.total_egp,
    itemCount: r.items[0]?.count ?? 0,
    createdAt: r.created_at,
    area: r.area,
    address: r.address,
    note: r.note,
    subtotalEgp: r.subtotal_egp,
    discountEgp: r.discount_egp,
    shippingFeeEgp: r.shipping_fee_egp,
    codFeeEgp: r.cod_fee_egp,
    items: r.order_items.map((i) => ({
      id: i.id,
      productNameEn: i.product_name_en,
      productNameAr: i.product_name_ar,
      brandName: i.brand_name,
      variantLabelEn: i.variant_label_en,
      variantLabelAr: i.variant_label_ar,
      imagePath: i.image_path,
      unitPriceEgp: i.unit_price_egp,
      quantity: i.quantity,
      lineTotalEgp: i.line_total_egp,
    })),
    proofs: proofs.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    events: r.order_events
      .map((e) => ({
        id: e.id,
        event: e.event,
        fromStatus: e.from_status,
        toStatus: e.to_status,
        note: e.note,
        createdAt: e.created_at,
        actor: e.actor,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    rejectedFromSamePhone: rejectedCount ?? 0,
  };
}
