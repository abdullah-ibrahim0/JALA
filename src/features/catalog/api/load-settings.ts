import { isDynamicServerError } from "@/shared/lib/safe-query";
import type { Settings } from "../types";
import { getSettings } from "./catalog";

const FALLBACK_SETTINGS: Settings = {
  storeNameEn: "JALA",
  storeNameAr: "جالا",
  whatsappNumber: null,
  consultationPhone: null,
  instapayHandle: null,
  walletNumbers: [],
  freeShippingThresholdEgp: null,
  codFeeEgp: 0,
  announcementEn: null,
  announcementAr: null,
  homepageSections: [],
  heroMedia: { mode: "default", videoPath: null, posterPath: null },
};

/**
 * Settings with a pre-migration fallback: render the shell without DB-driven config
 * rather than a blank page (BRIEF §14.4 — loud in the log, graceful for the visitor).
 */
export async function loadSettings(): Promise<Settings> {
  try {
    return await getSettings();
  } catch (error) {
    // Never swallow Next's dynamic-rendering signal (see shared/lib/safe-query).
    if (isDynamicServerError(error)) throw error;
    console.error(
      "settings unavailable (has supabase/schema.sql been run?)",
      error,
    );
    return FALLBACK_SETTINGS;
  }
}
