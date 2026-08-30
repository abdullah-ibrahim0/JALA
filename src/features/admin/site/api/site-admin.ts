import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";

/* ---------------- Promotions (offers) ---------------- */

export const adminPromotionSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1),
  type: z.enum(["percent", "fixed"]),
  value: z.number().int().positive(),
  scope: z.enum(["all", "product", "brand", "category"]),
  targetId: z.string().uuid().nullable(),
  badgeEn: z.string().trim().nullable(),
  badgeAr: z.string().trim().nullable(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  active: z.boolean(),
});
export type AdminPromotionInput = z.infer<typeof adminPromotionSchema>;
export type AdminPromotionRow = AdminPromotionInput & {
  id: string;
  targetLabel: string | null;
  createdAt: string;
};

const promoRow = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["percent", "fixed"]),
  value: z.number(),
  scope: z.enum(["all", "product", "brand", "category"]),
  target_id: z.string().nullable(),
  badge_en: z.string().nullable(),
  badge_ar: z.string().nullable(),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
  active: z.boolean(),
  created_at: z.string(),
});

export interface TargetOptions {
  products: { id: string; label: string }[];
  brands: { id: string; label: string }[];
  categories: { id: string; label: string }[];
}

/** Products the offer form previews against (BRIEF §11.2 "preview before publish"). */
export interface PreviewSample {
  id: string;
  nameEn: string;
  brandId: string;
  categoryId: string;
  priceEgp: number;
  compareAtPriceEgp: number | null;
}

const nameRow = z.object({ id: z.string(), name_en: z.string() });

export async function getTargetOptions(): Promise<TargetOptions> {
  const supabase = await createClient();
  const [p, b, c] = await Promise.all([
    supabase
      .from("products")
      .select("id, name_en")
      .order("name_en")
      .limit(1000),
    supabase.from("brands").select("id, name_en").order("name_en"),
    supabase.from("categories").select("id, name_en").order("name_en"),
  ]);
  const err = p.error ?? b.error ?? c.error;
  if (err) throw new Error(`target options: ${err.message}`);
  const map = (rows: unknown) =>
    z
      .array(nameRow)
      .parse(rows)
      .map((r) => ({ id: r.id, label: r.name_en }));
  return {
    products: map(p.data),
    brands: map(b.data),
    categories: map(c.data),
  };
}

export async function listPromotions(): Promise<AdminPromotionRow[]> {
  const supabase = await createClient();
  const [{ data, error }, targets] = await Promise.all([
    supabase
      .from("promotions")
      .select(
        "id, name, type, value, scope, target_id, badge_en, badge_ar, starts_at, ends_at, active, created_at",
      )
      .order("active", { ascending: false })
      .order("created_at", { ascending: false }),
    getTargetOptions(),
  ]);
  if (error) throw new Error(`promotions: ${error.message}`);
  const labels = new Map(
    [...targets.products, ...targets.brands, ...targets.categories].map((o) => [
      o.id,
      o.label,
    ]),
  );
  return z
    .array(promoRow)
    .parse(data)
    .map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      value: r.value,
      scope: r.scope,
      targetId: r.target_id,
      badgeEn: r.badge_en,
      badgeAr: r.badge_ar,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      active: r.active,
      targetLabel: r.target_id ? (labels.get(r.target_id) ?? null) : null,
      createdAt: r.created_at,
    }));
}

const sampleRow = z.object({
  id: z.string(),
  name_en: z.string(),
  brand_id: z.string(),
  category_id: z.string(),
  variants: z.array(
    z.object({
      price_egp: z.number(),
      compare_at_price_egp: z.number().nullable(),
      is_default: z.boolean(),
    }),
  ),
});

export async function listPreviewSamples(): Promise<PreviewSample[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name_en, brand_id, category_id, variants:product_variants (price_egp, compare_at_price_egp, is_default)",
    )
    .eq("active", true)
    .limit(300);
  if (error) throw new Error(`preview samples: ${error.message}`);
  return z
    .array(sampleRow)
    .parse(data)
    .flatMap((p) => {
      const v = p.variants.find((x) => x.is_default) ?? p.variants[0];
      return v
        ? [
            {
              id: p.id,
              nameEn: p.name_en,
              brandId: p.brand_id,
              categoryId: p.category_id,
              priceEgp: v.price_egp,
              compareAtPriceEgp: v.compare_at_price_egp,
            },
          ]
        : [];
    });
}

/* ---------------- Settings / homepage ---------------- */

export const HOMEPAGE_SECTION_KEYS = [
  "offers",
  "brands",
  "categories",
  "new_arrivals",
  "best_sellers",
  "concerns",
  "consultation",
] as const;
export type HomepageSectionKey = (typeof HOMEPAGE_SECTION_KEYS)[number];

export const homepageSectionSchema = z.object({
  key: z.enum(HOMEPAGE_SECTION_KEYS),
  enabled: z.boolean(),
  sort_order: z.number().int(),
});

export const heroMediaSchema = z.object({
  /** default = shipped brand clip; custom = uploaded to site-media; none = no video slide */
  mode: z.enum(["default", "custom", "none"]).default("default"),
  videoPath: z.string().nullable().default(null),
  posterPath: z.string().nullable().default(null),
});
export type HeroMedia = z.infer<typeof heroMediaSchema>;

export const adminSettingsSchema = z.object({
  storeNameEn: z.string().trim().min(1),
  storeNameAr: z.string().trim().min(1),
  whatsappNumber: z.string().trim().nullable(),
  consultationPhone: z.string().trim().nullable(),
  instapayHandle: z.string().trim().nullable(),
  walletNumbers: z.array(z.string().trim().min(1)),
  freeShippingThresholdEgp: z.number().int().min(0).nullable(),
  codFeeEgp: z.number().int().min(0),
  announcementEn: z.string().trim().nullable(),
  announcementAr: z.string().trim().nullable(),
});
export type AdminSettingsInput = z.infer<typeof adminSettingsSchema>;

export interface AdminSettings extends AdminSettingsInput {
  homepageSections: z.infer<typeof homepageSectionSchema>[];
  heroMedia: HeroMedia;
}

const settingsRow = z.object({
  store_name_en: z.string(),
  store_name_ar: z.string(),
  whatsapp_number: z.string().nullable(),
  consultation_phone: z.string().nullable(),
  instapay_handle: z.string().nullable(),
  wallet_numbers: z.array(z.string()),
  free_shipping_threshold_egp: z.number().nullable(),
  cod_fee_egp: z.number(),
  announcement_en: z.string().nullable(),
  announcement_ar: z.string().nullable(),
  homepage_sections: z.array(
    z.object({ key: z.string(), enabled: z.boolean(), sort_order: z.number() }),
  ),
  hero_media: z.unknown(),
});

export async function getAdminSettings(): Promise<AdminSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .select(
      "store_name_en, store_name_ar, whatsapp_number, consultation_phone, instapay_handle, wallet_numbers, free_shipping_threshold_egp, cod_fee_egp, announcement_en, announcement_ar, homepage_sections, hero_media",
    )
    .single();
  if (error) throw new Error(`settings: ${error.message}`);
  const s = settingsRow.parse(data);
  // Merge DB order with the known keys so a newly added section always shows up (disabled).
  const known = HOMEPAGE_SECTION_KEYS.map((key, i) => {
    const row = s.homepage_sections.find((r) => r.key === key);
    return {
      key,
      enabled: row?.enabled ?? false,
      sort_order: row?.sort_order ?? 100 + i,
    };
  }).sort((a, b) => a.sort_order - b.sort_order);
  const hero = heroMediaSchema.safeParse(s.hero_media ?? {});
  return {
    storeNameEn: s.store_name_en,
    storeNameAr: s.store_name_ar,
    whatsappNumber: s.whatsapp_number,
    consultationPhone: s.consultation_phone,
    instapayHandle: s.instapay_handle,
    walletNumbers: s.wallet_numbers,
    freeShippingThresholdEgp: s.free_shipping_threshold_egp,
    codFeeEgp: s.cod_fee_egp,
    announcementEn: s.announcement_en,
    announcementAr: s.announcement_ar,
    homepageSections: known,
    heroMedia: hero.success
      ? hero.data
      : { mode: "default", videoPath: null, posterPath: null },
  };
}

/* ---------------- Shipping zones ---------------- */

export const adminZoneSchema = z.object({
  id: z.string().uuid(),
  feeEgp: z.number().int().min(0),
  codFeeEgp: z.number().int().min(0),
  etaDaysMin: z.number().int().min(0),
  etaDaysMax: z.number().int().min(0),
  active: z.boolean(),
});
export type AdminZoneInput = z.infer<typeof adminZoneSchema>;
export type AdminZoneRow = AdminZoneInput & {
  slug: string;
  nameEn: string;
  nameAr: string;
  sortOrder: number;
};

const zoneRow = z.object({
  id: z.string(),
  slug: z.string(),
  name_en: z.string(),
  name_ar: z.string(),
  fee_egp: z.number(),
  cod_fee_egp: z.number(),
  eta_days_min: z.number(),
  eta_days_max: z.number(),
  active: z.boolean(),
  sort_order: z.number(),
});

export async function listAdminZones(): Promise<AdminZoneRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shipping_zones")
    .select(
      "id, slug, name_en, name_ar, fee_egp, cod_fee_egp, eta_days_min, eta_days_max, active, sort_order",
    )
    .order("sort_order");
  if (error) throw new Error(`zones: ${error.message}`);
  return z
    .array(zoneRow)
    .parse(data)
    .map((zn) => ({
      id: zn.id,
      slug: zn.slug,
      nameEn: zn.name_en,
      nameAr: zn.name_ar,
      feeEgp: zn.fee_egp,
      codFeeEgp: zn.cod_fee_egp,
      etaDaysMin: zn.eta_days_min,
      etaDaysMax: zn.eta_days_max,
      active: zn.active,
      sortOrder: zn.sort_order,
    }));
}

/* ---------------- Consultation inbox ---------------- */

export const CONSULTATION_STATUSES = ["new", "contacted", "closed"] as const;
export type ConsultationStatus = (typeof CONSULTATION_STATUSES)[number];

export interface ConsultationRow {
  id: string;
  name: string;
  phone: string;
  concern: string;
  preferredContact: "whatsapp" | "call";
  status: ConsultationStatus;
  createdAt: string;
  handledAt: string | null;
}

const consultationRow = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
  concern: z.string(),
  preferred_contact: z.enum(["whatsapp", "call"]),
  status: z.enum(CONSULTATION_STATUSES),
  created_at: z.string(),
  handled_at: z.string().nullable(),
});

export async function listConsultations(): Promise<ConsultationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("consultation_requests")
    .select(
      "id, name, phone, concern, preferred_contact, status, created_at, handled_at",
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(`consultations: ${error.message}`);
  return z
    .array(consultationRow)
    .parse(data)
    .map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      concern: r.concern,
      preferredContact: r.preferred_contact,
      status: r.status,
      createdAt: r.created_at,
      handledAt: r.handled_at,
    }));
}
