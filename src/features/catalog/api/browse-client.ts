"use client";

import { createClient } from "@/shared/lib/supabase/client";
import {
  browseRpcArgs,
  parseBrowseRows,
  type BrowseFilters,
  type BrowsePage,
} from "../browse-shared";

/** Browser-side page fetch for "Load more" and filter changes (anon RLS read). */
export async function browsePage(
  filters: BrowseFilters,
  offset: number,
): Promise<BrowsePage> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc(
    "browse_catalog",
    browseRpcArgs(filters, offset),
  );
  if (error) throw new Error(`browse: ${error.message}`);
  return parseBrowseRows(data);
}
