"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";
import { getStaffSession } from "../auth/api/session";
import {
  CONSULTATION_STATUSES,
  adminPromotionSchema,
  adminSettingsSchema,
  adminZoneSchema,
  heroMediaSchema,
  homepageSectionSchema,
  type AdminPromotionInput,
  type AdminSettingsInput,
  type AdminZoneInput,
  type HeroMedia,
} from "./api/site-admin";

export type SaveResult =
  { ok: true; id: string } | { ok: false; error: string; field?: string };

async function requireStaff() {
  const session = await getStaffSession();
  if (!session) throw new Error("not_staff");
  return session;
}

function revalidateStore() {
  revalidatePath("/[locale]", "layout");
  revalidatePath("/admin", "layout");
}

function fail(e: unknown): SaveResult {
  return { ok: false, error: e instanceof Error ? e.message : "unknown" };
}

/* ---------------- Promotions ---------------- */

export async function savePromotionAction(
  input: AdminPromotionInput,
): Promise<SaveResult> {
  const parsed = adminPromotionSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "invalid",
      field: parsed.error.issues[0]?.path.join("."),
    };
  const p = parsed.data;
  if (p.type === "percent" && p.value > 100)
    return { ok: false, error: "invalid", field: "value" };
  if (p.scope !== "all" && !p.targetId)
    return { ok: false, error: "invalid", field: "targetId" };
  if (p.startsAt && p.endsAt && p.startsAt > p.endsAt)
    return { ok: false, error: "invalid", field: "endsAt" };
  try {
    await requireStaff();
    const supabase = await createClient();
    const row = {
      name: p.name,
      type: p.type,
      value: p.value,
      scope: p.scope,
      target_id: p.scope === "all" ? null : p.targetId,
      badge_en: p.badgeEn || null,
      badge_ar: p.badgeAr || null,
      starts_at: p.startsAt,
      ends_at: p.endsAt,
      active: p.active,
    };
    if (p.id) {
      const { error } = await supabase
        .from("promotions")
        .update(row)
        .eq("id", p.id);
      if (error) return { ok: false, error: error.message };
      revalidateStore();
      return { ok: true, id: p.id };
    }
    const { data, error } = await supabase
      .from("promotions")
      .insert(row)
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id: z.object({ id: z.string() }).parse(data).id };
  } catch (e) {
    return fail(e);
  }
}

export async function setPromotionActiveAction(
  id: string,
  active: boolean,
): Promise<SaveResult> {
  try {
    await requireStaff();
    const supabase = await createClient();
    const { error } = await supabase
      .from("promotions")
      .update({ active })
      .eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function deletePromotionAction(id: string): Promise<SaveResult> {
  try {
    await requireStaff();
    const supabase = await createClient();
    const { error } = await supabase.from("promotions").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

/* ---------------- Homepage & settings ---------------- */

export async function saveHomepageAction(input: {
  sections: z.infer<typeof homepageSectionSchema>[];
  heroMedia: HeroMedia;
}): Promise<SaveResult> {
  const parsed = z
    .object({
      sections: z.array(homepageSectionSchema),
      heroMedia: heroMediaSchema,
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (
    parsed.data.heroMedia.mode === "custom" &&
    !parsed.data.heroMedia.videoPath
  ) {
    return { ok: false, error: "invalid", field: "videoPath" };
  }
  try {
    await requireStaff();
    const supabase = await createClient();
    const { error } = await supabase
      .from("settings")
      .update({
        homepage_sections: parsed.data.sections.map((s, i) => ({
          ...s,
          sort_order: i + 1,
        })),
        hero_media: parsed.data.heroMedia,
      })
      .eq("id", true);
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id: "settings" };
  } catch (e) {
    return fail(e);
  }
}

export async function saveSettingsAction(
  input: AdminSettingsInput,
): Promise<SaveResult> {
  const parsed = adminSettingsSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "invalid",
      field: parsed.error.issues[0]?.path.join("."),
    };
  const s = parsed.data;
  try {
    await requireStaff();
    const supabase = await createClient();
    const { error } = await supabase
      .from("settings")
      .update({
        store_name_en: s.storeNameEn,
        store_name_ar: s.storeNameAr,
        whatsapp_number: s.whatsappNumber || null,
        consultation_phone: s.consultationPhone || null,
        instapay_handle: s.instapayHandle || null,
        wallet_numbers: s.walletNumbers.filter(Boolean),
        free_shipping_threshold_egp: s.freeShippingThresholdEgp,
        cod_fee_egp: s.codFeeEgp,
        announcement_en: s.announcementEn || null,
        announcement_ar: s.announcementAr || null,
      })
      .eq("id", true);
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id: "settings" };
  } catch (e) {
    return fail(e);
  }
}

/* ---------------- Shipping zones ---------------- */

export async function saveZonesAction(
  input: AdminZoneInput[],
): Promise<{ updated: number; error?: string }> {
  const parsed = z.array(adminZoneSchema).safeParse(input);
  if (!parsed.success) return { updated: 0, error: "invalid" };
  try {
    await requireStaff();
    const supabase = await createClient();
    let updated = 0;
    for (const zn of parsed.data) {
      if (zn.etaDaysMin > zn.etaDaysMax) return { updated, error: "eta" };
      const { error } = await supabase
        .from("shipping_zones")
        .update({
          fee_egp: zn.feeEgp,
          cod_fee_egp: zn.codFeeEgp,
          eta_days_min: zn.etaDaysMin,
          eta_days_max: zn.etaDaysMax,
          active: zn.active,
        })
        .eq("id", zn.id);
      if (error) return { updated, error: error.message };
      updated++;
    }
    revalidateStore();
    return { updated };
  } catch (e) {
    return { updated: 0, error: e instanceof Error ? e.message : "unknown" };
  }
}

/* ---------------- Consultations ---------------- */

export async function setConsultationStatusAction(
  id: string,
  status: string,
): Promise<SaveResult> {
  const parsed = z.enum(CONSULTATION_STATUSES).safeParse(status);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    const session = await requireStaff();
    const supabase = await createClient();
    const handled = parsed.data !== "new";
    const { error } = await supabase
      .from("consultation_requests")
      .update({
        status: parsed.data,
        handled_by: handled ? session.userId : null,
        handled_at: handled ? new Date().toISOString() : null,
      })
      .eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin", "layout");
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}
