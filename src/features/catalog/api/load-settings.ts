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
};

/**
 * Settings with a pre-migration fallback: render the shell without DB-driven config
 * rather than a blank page (BRIEF §14.4 — loud in the log, graceful for the visitor).
 */
export async function loadSettings(): Promise<Settings> {
  try {
    return await getSettings();
  } catch (error) {
    // Never swallow Next's dynamic-rendering signal — that is how a route is
    // correctly marked dynamic during a prerender attempt.
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      (error as { digest?: string }).digest === "DYNAMIC_SERVER_USAGE"
    ) {
      throw error;
    }
    console.error(
      "settings unavailable (has supabase/schema.sql been run?)",
      error,
    );
    return FALLBACK_SETTINGS;
  }
}
