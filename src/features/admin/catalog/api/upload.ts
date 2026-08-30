"use client";

import { createClient } from "@/shared/lib/supabase/client";

/**
 * Browser uploads to the public buckets with the staff session (storage RLS: staff
 * write). Images are compressed to WebP client-side so the owner's phone photos don't
 * ship at 5 MB. Returns the storage path to save on the row.
 */
export async function uploadPublicImage(
  bucket: "product-images" | "brand-logos" | "site-media",
  folder: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const isSvg = file.type === "image/svg+xml";
  let blob: Blob = file;
  const ext = isSvg ? "svg" : "webp";
  if (!isSvg) {
    const imageCompression = (await import("browser-image-compression"))
      .default;
    blob = await imageCompression(file, {
      maxSizeMB: 0.6,
      maxWidthOrHeight: 1600,
      fileType: "image/webp",
      useWebWorker: true,
      onProgress: (p) => onProgress?.(Math.round(p * 0.6)),
    });
  }
  const safeName = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40);
  const path = `${folder}/${Date.now()}-${safeName || "image"}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, blob, {
    contentType: isSvg ? "image/svg+xml" : "image/webp",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  onProgress?.(100);
  return path;
}

/** Raw upload (video / large file): no compression; size-capped so a phone clip cannot stall the admin. */
export async function uploadPublicFile(
  bucket: "site-media",
  folder: string,
  file: File,
  maxBytes = 40 * 1024 * 1024,
): Promise<string> {
  if (file.size > maxBytes) throw new Error("file_too_large");
  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  const path = `${folder}/${Date.now()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}
