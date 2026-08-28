"use client";

import { z } from "zod";
import { createClient } from "@/shared/lib/supabase/client";
import { env } from "@/shared/lib/env";
import type { PaymentMethod } from "@/shared/lib/order-status";

/**
 * Checkout data access (client side). Orders are created ONLY through the
 * create_order RPC — totals are computed by the database, the client never
 * sends a price (BRIEF §14.3).
 */

export interface CreateOrderInput {
  customerName: string;
  phone: string; // canonical 01XXXXXXXXX
  isWhatsapp: boolean;
  governorateId: string;
  area: string | null;
  address: string;
  note: string | null;
  paymentMethod: PaymentMethod;
  items: { variantId: string; quantity: number }[];
}

const createOrderResult = z.object({
  order_id: z.string(),
  order_number: z.string(),
  access_token: z.string(),
  subtotal_egp: z.number(),
  shipping_fee_egp: z.number(),
  cod_fee_egp: z.number(),
  total_egp: z.number(),
});
export type CreateOrderResult = z.infer<typeof createOrderResult>;

/** Maps the DB's named exceptions to stable error codes the form can translate. */
export type OrderErrorCode =
  | "invalid_name"
  | "invalid_phone"
  | "invalid_address"
  | "invalid_governorate"
  | "empty_cart"
  | "variant_unavailable"
  | "insufficient_stock"
  | "network"
  | "unknown";

export class OrderError extends Error {
  constructor(
    public code: OrderErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "OrderError";
  }
}

function toOrderError(message: string): OrderError {
  const known: OrderErrorCode[] = [
    "invalid_name",
    "invalid_phone",
    "invalid_address",
    "invalid_governorate",
    "empty_cart",
    "variant_unavailable",
  ];
  const hit = known.find((code) => message.includes(code));
  if (hit) return new OrderError(hit);
  if (message.includes("insufficient_stock"))
    return new OrderError("insufficient_stock", message);
  if (message.includes("Failed to fetch")) return new OrderError("network");
  return new OrderError("unknown", message);
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("create_order", {
    payload: {
      customer_name: input.customerName,
      phone: input.phone,
      is_whatsapp: input.isWhatsapp,
      governorate_id: input.governorateId,
      area: input.area,
      address: input.address,
      note: input.note,
      payment_method: input.paymentMethod,
      items: input.items.map((i) => ({
        variant_id: i.variantId,
        quantity: i.quantity,
      })),
    },
  });
  if (error) throw toOrderError(error.message);
  return createOrderResult.parse(data);
}

export async function submitPaymentProof(
  accessToken: string,
  storagePath: string,
  senderReference: string | null,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc("submit_payment_proof", {
    p_token: accessToken,
    p_storage_path: storagePath,
    p_sender_reference: senderReference,
  });
  if (error) throw toOrderError(error.message);
}

/**
 * Uploads a payment proof with REAL progress (BRIEF §7.3) via XHR — supabase-js
 * upload has no progress events. Path is prefixed with the order token, which
 * submit_payment_proof verifies server-side.
 */
export function uploadPaymentProof(
  accessToken: string,
  file: Blob,
  fileName: string,
  onProgress: (percent: number) => void,
): { promise: Promise<string>; abort: () => void } {
  const path = `${accessToken}/${Date.now()}-${fileName}`;
  const url = `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/payment-proofs/${path}`;
  const xhr = new XMLHttpRequest();

  const promise = new Promise<string>((resolve, reject) => {
    xhr.open("POST", url);
    xhr.setRequestHeader(
      "Authorization",
      `Bearer ${env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}`,
    );
    xhr.setRequestHeader("apikey", env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(path);
      else reject(new OrderError("unknown", `upload failed: ${xhr.status}`));
    };
    xhr.onerror = () => reject(new OrderError("network"));
    xhr.onabort = () => reject(new OrderError("unknown", "aborted"));
    xhr.send(file);
  });

  return { promise, abort: () => xhr.abort() };
}

/**
 * Prepares a proof image for Egyptian mobile data (BRIEF §7.3): converts HEIC
 * (iPhone screenshots) to JPEG, then compresses to under ~500KB.
 */
export async function prepareProofImage(
  file: File,
): Promise<{ blob: Blob; fileName: string }> {
  let working: Blob = file;
  const name = file.name.replace(/\.[^.]+$/, "");

  const isHeic =
    /image\/hei(c|f)/.test(file.type) || /\.hei(c|f)$/i.test(file.name);
  if (isHeic) {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.9,
    });
    working = Array.isArray(converted) ? converted[0] : converted;
  }

  const imageCompression = (await import("browser-image-compression")).default;
  const compressed = await imageCompression(
    new File([working], `${name}.jpg`, { type: "image/jpeg" }),
    {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 2000,
      useWebWorker: true,
    },
  );
  return { blob: compressed, fileName: `${name}.jpg` };
}
