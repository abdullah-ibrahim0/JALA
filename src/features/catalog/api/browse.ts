import { createClient } from "@/shared/lib/supabase/server";
import {
  browseRpcArgs,
  parseBrowseRows,
  type BrowseFilters,
  type BrowsePage,
} from "../browse-shared";

/** Server-side first page (SSR honors shared/bookmarked filter URLs). */
export async function browsePageServer(
  filters: BrowseFilters,
  offset = 0,
): Promise<BrowsePage> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "browse_catalog",
    browseRpcArgs(filters, offset),
  );
  if (error) throw new Error(`browse: ${error.message}`);
  return parseBrowseRows(data);
}
