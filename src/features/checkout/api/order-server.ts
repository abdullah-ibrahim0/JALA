import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";

/** Server-side guest order lookup, keyed on the unguessable token (BRIEF §6.3). */

const orderItem = z.object({
  product_name_en: z.string(),
  product_name_ar: z.string().nullable(),
  brand_name: z.string().nullable(),
  variant_label_en: z.string(),
  variant_label_ar: z.string().nullable(),
  image_path: z.string().nullable(),
  unit_price_egp: z.number(),
  quantity: z.number(),
  line_total_egp: z.number(),
});

const orderResult = z.object({
  order_number: z.string(),
  created_at: z.string(),
  customer_name: z.string(),
  phone: z.string(),
  governorate_en: z.string(),
  governorate_ar: z.string(),
  area: z.string().nullable(),
  address: z.string(),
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
  subtotal_egp: z.number(),
  discount_egp: z.number(),
  shipping_fee_egp: z.number(),
  cod_fee_egp: z.number(),
  total_egp: z.number(),
  has_proof: z.boolean(),
  items: z.array(orderItem),
});
export type GuestOrder = z.infer<typeof orderResult>;

export async function getOrderByToken(
  token: string,
): Promise<GuestOrder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_order_by_token", {
    p_token: token,
  });
  if (error) throw new Error(`get_order_by_token: ${error.message}`);
  if (data == null) return null;
  return orderResult.parse(data);
}
