import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";
import {
  FULFILLMENT_STATUSES,
  PAYMENT_STATUSES,
  type FulfillmentStatus,
  type PaymentStatus,
} from "@/shared/lib/order-status";

export interface MyOrder {
  id: string;
  orderNumber: string;
  accessToken: string;
  createdAt: string;
  totalEgp: number;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  itemCount: number;
}

const orderRow = z.object({
  id: z.string(),
  order_number: z.string(),
  access_token: z.string(),
  created_at: z.string(),
  total_egp: z.number(),
  payment_status: z.enum(PAYMENT_STATUSES),
  fulfillment_status: z.enum(FULFILLMENT_STATUSES),
  order_items: z.array(z.object({ quantity: z.number() })),
});

/**
 * The signed-in shopper's own orders.
 *
 * No user filter here on purpose: the `own_orders` RLS policy already scopes this to
 * `auth.uid()`, and adding a client-side `.eq("user_id", …)` would suggest the filter
 * is what protects the data. `create_order` stamps `auth.uid()` at insert, so orders
 * placed while signed in appear here automatically; guest orders stay reachable only
 * through their access-token link, which is the intended behaviour.
 */
export async function getMyOrders(limit = 20): Promise<MyOrder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, access_token, created_at, total_egp, payment_status, fulfillment_status, order_items(quantity)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];

  return z
    .array(orderRow)
    .parse(data)
    .map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      accessToken: row.access_token,
      createdAt: row.created_at,
      totalEgp: row.total_egp,
      paymentStatus: row.payment_status,
      fulfillmentStatus: row.fulfillment_status,
      itemCount: row.order_items.reduce((sum, i) => sum + i.quantity, 0),
    }));
}
