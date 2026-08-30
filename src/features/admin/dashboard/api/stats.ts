import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";

/** The four numbers the owner checks in the morning (BRIEF §11.2) + two short lists. */

export interface DashboardStats {
  ordersToday: number;
  revenueTodayEgp: number;
  awaitingVerification: number;
  lowStock: {
    productNameEn: string;
    variantLabelEn: string;
    stockQty: number;
    slug: string;
  }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    totalEgp: number;
    paymentMethod: "cod" | "instapay";
    paymentStatus: "unpaid" | "proof_submitted" | "verified" | "rejected";
    fulfillmentStatus: string;
    createdAt: string;
  }[];
}

const orderRow = z.object({
  id: z.string(),
  order_number: z.string(),
  customer_name: z.string(),
  total_egp: z.number(),
  payment_method: z.enum(["cod", "instapay"]),
  payment_status: z.enum(["unpaid", "proof_submitted", "verified", "rejected"]),
  fulfillment_status: z.string(),
  created_at: z.string(),
});

const lowStockRow = z.object({
  label_en: z.string(),
  stock_qty: z.number(),
  product: z.object({ name_en: z.string(), slug: z.string() }),
});

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await createClient();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [today, awaiting, low, recent] = await Promise.all([
    supabase
      .from("orders")
      .select("total_egp")
      .gte("created_at", startOfDay.toISOString())
      .neq("fulfillment_status", "cancelled"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("payment_status", "proof_submitted"),
    supabase
      .from("product_variants")
      .select("label_en, stock_qty, product:products (name_en, slug)")
      .lte("stock_qty", 5)
      .eq("active", true)
      .order("stock_qty")
      .limit(8),
    supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, total_egp, payment_method, payment_status, fulfillment_status, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  if (today.error) throw new Error(`orders today: ${today.error.message}`);
  if (awaiting.error) throw new Error(`awaiting: ${awaiting.error.message}`);
  if (low.error) throw new Error(`low stock: ${low.error.message}`);
  if (recent.error) throw new Error(`recent: ${recent.error.message}`);

  const todayRows = z
    .array(z.object({ total_egp: z.number() }))
    .parse(today.data);
  return {
    ordersToday: todayRows.length,
    revenueTodayEgp: todayRows.reduce((s, r) => s + r.total_egp, 0),
    awaitingVerification: awaiting.count ?? 0,
    lowStock: z
      .array(lowStockRow)
      .parse(low.data)
      .map((r) => ({
        productNameEn: r.product.name_en,
        slug: r.product.slug,
        variantLabelEn: r.label_en,
        stockQty: r.stock_qty,
      })),
    recentOrders: z
      .array(orderRow)
      .parse(recent.data)
      .map((r) => ({
        id: r.id,
        orderNumber: r.order_number,
        customerName: r.customer_name,
        totalEgp: r.total_egp,
        paymentMethod: r.payment_method,
        paymentStatus: r.payment_status,
        fulfillmentStatus: r.fulfillment_status,
        createdAt: r.created_at,
      })),
  };
}
