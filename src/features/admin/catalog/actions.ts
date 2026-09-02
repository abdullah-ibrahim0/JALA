"use server";

import { revalidatePath } from "next/cache";
import { UNDEFINED_COLUMN } from "@/shared/lib/postgres-errors";
import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/server";
import { getStaffSession } from "../auth/api/session";
import {
  adminBrandSchema,
  adminCategorySchema,
  adminProductSchema,
  type AdminBrandInput,
  type AdminCategoryInput,
  type AdminProductInput,
} from "./api/catalog-admin";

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

/* ---------------- Products ---------------- */

export async function saveProductAction(
  input: AdminProductInput,
): Promise<SaveResult> {
  const parsed = adminProductSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: "invalid", field: issue?.path.join(".") };
  }
  const p = parsed.data;
  if (p.variants.filter((v) => v.isDefault).length !== 1) {
    return { ok: false, error: "one_default_variant", field: "variants" };
  }
  try {
    await requireStaff();
    const supabase = await createClient();
    const productRow = {
      slug: p.slug,
      brand_id: p.brandId,
      category_id: p.categoryId,
      name_en: p.nameEn,
      name_ar: p.nameAr || null,
      short_desc_en: p.shortDescEn || null,
      short_desc_ar: p.shortDescAr || null,
      long_desc_en: p.longDescEn || null,
      long_desc_ar: p.longDescAr || null,
      how_to_use_en: p.howToUseEn || null,
      how_to_use_ar: p.howToUseAr || null,
      ingredients_en: p.ingredientsEn || null,
      ingredients_ar: p.ingredientsAr || null,
      skin_concerns: p.skinConcerns,
      search_aliases: p.searchAliases.map((a) => a.trim()).filter(Boolean),
      featured: p.featured,
      best_seller: p.bestSeller,
      active: p.active,
    };

    let productId = p.id;
    if (productId) {
      const { error } = await supabase
        .from("products")
        .update(productRow)
        .eq("id", productId);
      if (error)
        return {
          ok: false,
          error: error.message,
          field: error.message.includes("slug") ? "slug" : undefined,
        };
    } else {
      const { data, error } = await supabase
        .from("products")
        .insert(productRow)
        .select("id")
        .single();
      if (error)
        return {
          ok: false,
          error: error.message,
          field: error.message.includes("slug") ? "slug" : undefined,
        };
      productId = z.object({ id: z.string() }).parse(data).id;
    }

    // Variants: upsert the ones in the form, delete the ones removed.
    const keptVariantIds = p.variants
      .map((v) => v.id)
      .filter((id): id is string => !!id);
    const existing = await supabase
      .from("product_variants")
      .select("id")
      .eq("product_id", productId);
    if (existing.error) return { ok: false, error: existing.error.message };
    const toDelete = z
      .array(z.object({ id: z.string() }))
      .parse(existing.data)
      .map((r) => r.id)
      .filter((id) => !keptVariantIds.includes(id));
    if (toDelete.length) {
      // Referenced by order_items (set null on delete) — safe; stock history lives in snapshots.
      const del = await supabase
        .from("product_variants")
        .delete()
        .in("id", toDelete);
      if (del.error)
        return { ok: false, error: del.error.message, field: "variants" };
    }
    // Clear default flags first so the unique partial index never trips mid-update.
    const clear = await supabase
      .from("product_variants")
      .update({ is_default: false })
      .eq("product_id", productId);
    if (clear.error)
      return { ok: false, error: clear.error.message, field: "variants" };
    for (const [i, v] of p.variants.entries()) {
      const row = {
        product_id: productId,
        label_en: v.labelEn,
        label_ar: v.labelAr || null,
        shade_hex: v.shadeHex || null,
        price_egp: v.priceEgp,
        compare_at_price_egp: v.compareAtPriceEgp,
        stock_qty: v.stockQty,
        is_default: v.isDefault,
        active: v.active,
        sort_order: i,
      };
      const res = v.id
        ? await supabase.from("product_variants").update(row).eq("id", v.id)
        : await supabase.from("product_variants").insert(row);
      if (res.error)
        return { ok: false, error: res.error.message, field: "variants" };
    }

    // Images: replace the set (small lists; order = array order).
    const delImages = await supabase
      .from("product_images")
      .delete()
      .eq("product_id", productId);
    if (delImages.error)
      return { ok: false, error: delImages.error.message, field: "images" };
    if (p.images.length) {
      const ins = await supabase.from("product_images").insert(
        p.images.map((img, i) => ({
          product_id: productId,
          path: img.path,
          variant_id: img.variantId,
          alt_en: img.altEn,
          alt_ar: img.altAr,
          sort_order: i,
        })),
      );
      if (ins.error)
        return { ok: false, error: ins.error.message, field: "images" };
    }

    revalidateStore();
    return { ok: true, id: productId };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

export async function setProductActiveAction(
  id: string,
  active: boolean,
): Promise<SaveResult> {
  try {
    await requireStaff();
    const supabase = await createClient();
    const { error } = await supabase
      .from("products")
      .update({ active })
      .eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

const bulkUpdateSchema = z.array(
  z.object({
    variantId: z.string().uuid(),
    priceEgp: z.number().int().min(0),
    compareAtPriceEgp: z.number().int().positive().nullable(),
    stockQty: z.number().int().min(0),
  }),
);

/** Bulk price/stock edit (BRIEF §11.2): one action, many rows, only changed rows sent. */
export async function bulkUpdateVariantsAction(
  input: z.infer<typeof bulkUpdateSchema>,
): Promise<{ updated: number; error?: string }> {
  const parsed = bulkUpdateSchema.safeParse(input);
  if (!parsed.success) return { updated: 0, error: "invalid" };
  try {
    await requireStaff();
    const supabase = await createClient();
    let updated = 0;
    for (const row of parsed.data.slice(0, 500)) {
      const { error } = await supabase
        .from("product_variants")
        .update({
          price_egp: row.priceEgp,
          compare_at_price_egp: row.compareAtPriceEgp,
          stock_qty: row.stockQty,
        })
        .eq("id", row.variantId);
      if (error) return { updated, error: error.message };
      updated++;
    }
    revalidateStore();
    return { updated };
  } catch (e) {
    return { updated: 0, error: e instanceof Error ? e.message : "unknown" };
  }
}

/* ---------------- Brands ---------------- */

export async function saveBrandAction(
  input: AdminBrandInput,
): Promise<SaveResult> {
  const parsed = adminBrandSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "invalid",
      field: parsed.error.issues[0]?.path.join("."),
    };
  }
  const b = parsed.data;
  try {
    await requireStaff();
    const supabase = await createClient();
    const row = {
      slug: b.slug,
      name_en: b.nameEn,
      name_ar: b.nameAr || null,
      logo_path: b.logoPath,
      logo_source_url: b.logoSourceUrl,
      logo_retrieved_at: b.logoPath ? new Date().toISOString() : null,
      country: b.country || null,
      featured: b.featured,
      verified: b.verified,
      active: b.active,
      sort_order: b.sortOrder,
      search_aliases: b.searchAliases.map((a) => a.trim()).filter(Boolean),
    };
    if (b.id) {
      const { error } = await supabase
        .from("brands")
        .update(row)
        .eq("id", b.id);
      if (error) return { ok: false, error: error.message };
      revalidateStore();
      return { ok: true, id: b.id };
    }
    const { data, error } = await supabase
      .from("brands")
      .insert(row)
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id: z.object({ id: z.string() }).parse(data).id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

export async function deleteBrandAction(id: string): Promise<SaveResult> {
  try {
    await requireStaff();
    const supabase = await createClient();
    const { error } = await supabase.from("brands").delete().eq("id", id);
    // FK from products blocks deletion when the brand still has products — surfaced to the UI.
    if (error)
      return {
        ok: false,
        error: error.code === "23503" ? "has_products" : error.message,
      };
    revalidateStore();
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

/* ---------------- Categories ---------------- */

export async function saveCategoryAction(
  input: AdminCategoryInput,
): Promise<SaveResult> {
  const parsed = adminCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "invalid",
      field: parsed.error.issues[0]?.path.join("."),
    };
  }
  const c = parsed.data;
  if (c.id && c.parentId === c.id)
    return { ok: false, error: "self_parent", field: "parentId" };
  try {
    await requireStaff();
    const supabase = await createClient();
    const base = {
      slug: c.slug,
      parent_id: c.parentId,
      name_en: c.nameEn,
      name_ar: c.nameAr || null,
      image_path: c.imagePath,
      active: c.active,
      sort_order: c.sortOrder,
    };
    // `show_on_homepage` arrives with supabase/homepage-curation.sql. Save the rest
    // rather than failing outright when the owner hasn't applied it yet.
    const row = { ...base, show_on_homepage: c.showOnHomepage };
    if (c.id) {
      let { error } = await supabase
        .from("categories")
        .update(row)
        .eq("id", c.id);
      if (error?.code === UNDEFINED_COLUMN) {
        ({ error } = await supabase
          .from("categories")
          .update(base)
          .eq("id", c.id));
      }
      if (error) return { ok: false, error: error.message };
      revalidateStore();
      return { ok: true, id: c.id };
    }
    let { data, error } = await supabase
      .from("categories")
      .insert(row)
      .select("id")
      .single();
    if (error?.code === UNDEFINED_COLUMN) {
      ({ data, error } = await supabase
        .from("categories")
        .insert(base)
        .select("id")
        .single());
    }
    if (error) return { ok: false, error: error.message };
    revalidateStore();
    return { ok: true, id: z.object({ id: z.string() }).parse(data).id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

export async function reorderCategoriesAction(
  orderedIds: string[],
): Promise<SaveResult> {
  try {
    await requireStaff();
    const supabase = await createClient();
    for (const [i, id] of orderedIds.entries()) {
      const { error } = await supabase
        .from("categories")
        .update({ sort_order: i })
        .eq("id", id);
      if (error) return { ok: false, error: error.message };
    }
    revalidateStore();
    return { ok: true, id: "reorder" };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}

export async function deleteCategoryAction(id: string): Promise<SaveResult> {
  try {
    await requireStaff();
    const supabase = await createClient();
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error)
      return {
        ok: false,
        error: error.code === "23503" ? "has_products" : error.message,
      };
    revalidateStore();
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "unknown" };
  }
}
