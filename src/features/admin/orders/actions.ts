"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  canTransitionFulfillment,
  canTransitionPayment,
  FULFILLMENT_STATUSES,
  type FulfillmentStatus,
} from "@/shared/lib/order-status";
import { createClient } from "@/shared/lib/supabase/server";
import { getStaffSession } from "../auth/api/session";

/**
 * Order mutations (server actions). Authorization is enforced by RLS (staff policies)
 * and the DB transition trigger; we ALSO check the shared state machine here so the UI
 * never even attempts an illegal move (BRIEF §14.3 — one machine, both surfaces).
 */

export type ActionResult = { ok: true } | { ok: false; error: string };

async function requireStaff() {
  const session = await getStaffSession();
  if (!session) throw new Error("not_staff");
  return session;
}

const orderState = z.object({
  payment_method: z.enum(["cod", "instapay"]),
  payment_status: z.enum(["unpaid", "proof_submitted", "verified", "rejected"]),
  fulfillment_status: z.enum(FULFILLMENT_STATUSES),
});

async function loadState(orderId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("payment_method, payment_status, fulfillment_status")
    .eq("id", orderId)
    .single();
  if (error) throw new Error(error.message);
  return { supabase, state: orderState.parse(data) };
}

export async function transitionFulfillmentAction(
  orderId: string,
  to: FulfillmentStatus,
): Promise<ActionResult> {
  try {
    await requireStaff();
    const { supabase, state } = await loadState(orderId);
    if (
      !canTransitionFulfillment(state.fulfillment_status, to, {
        paymentMethod: state.payment_method,
        paymentStatus: state.payment_status,
      })
    ) {
      return { ok: false, error: "illegal_transition" };
    }
    const { error } = await supabase
      .from("orders")
      .update({ fulfillment_status: to })
      .eq("id", orderId);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

export async function bulkTransitionAction(
  orderIds: string[],
  to: FulfillmentStatus,
): Promise<{ done: number; skipped: number }> {
  let done = 0;
  let skipped = 0;
  for (const id of orderIds.slice(0, 100)) {
    const result = await transitionFulfillmentAction(id, to);
    if (result.ok) done++;
    else skipped++;
  }
  return { done, skipped };
}

/** Verify: the admin has compared screenshot, amount and reference side by side (§7.4). */
export async function verifyPaymentAction(
  orderId: string,
  proofId: string,
): Promise<ActionResult> {
  try {
    const session = await requireStaff();
    const { supabase, state } = await loadState(orderId);
    if (!canTransitionPayment(state.payment_status, "verified")) {
      return { ok: false, error: "illegal_transition" };
    }
    const now = new Date().toISOString();
    const proof = await supabase
      .from("payment_proofs")
      .update({ reviewed_by: session.userId, reviewed_at: now })
      .eq("id", proofId);
    if (proof.error) return { ok: false, error: proof.error.message };
    const { error } = await supabase
      .from("orders")
      .update({ payment_status: "verified" })
      .eq("id", orderId);
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

const rejectInput = z.object({
  orderId: z.string().uuid(),
  proofId: z.string().uuid(),
  note: z.string().trim().min(3).max(500),
});

/** Reject requires a note (BRIEF §11.2) — it is written to the proof AND the audit trail. */
export async function rejectPaymentAction(
  input: z.infer<typeof rejectInput>,
): Promise<ActionResult> {
  const parsed = rejectInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "note_required" };
  try {
    const session = await requireStaff();
    const { supabase, state } = await loadState(parsed.data.orderId);
    if (!canTransitionPayment(state.payment_status, "rejected")) {
      return { ok: false, error: "illegal_transition" };
    }
    const now = new Date().toISOString();
    const proof = await supabase
      .from("payment_proofs")
      .update({
        reviewed_by: session.userId,
        reviewed_at: now,
        review_note: parsed.data.note,
      })
      .eq("id", parsed.data.proofId);
    if (proof.error) return { ok: false, error: proof.error.message };
    const { error } = await supabase
      .from("orders")
      .update({ payment_status: "rejected" })
      .eq("id", parsed.data.orderId);
    if (error) return { ok: false, error: error.message };
    // The trigger logs the status change; add the human note beside it.
    await supabase.from("order_events").insert({
      order_id: parsed.data.orderId,
      actor: session.userId,
      event: "payment_rejected_note",
      note: parsed.data.note,
    });
    revalidatePath(`/admin/orders/${parsed.data.orderId}`);
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}
