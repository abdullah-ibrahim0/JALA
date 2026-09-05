/**
 * Wishlist merge on sign-in: the union of what this device saved and what the account
 * already held.
 *
 * Union, not "server wins" or "local wins", because a heart is a boolean with no
 * timestamp — there is no way to tell a removal from a never-added. Union can
 * therefore resurrect something the shopper un-hearted on another device, which is
 * mildly annoying; the alternatives silently delete things they meant to keep, which
 * is worse. Removals made while signed in propagate normally.
 *
 * Order is preserved (server first, then anything new from this device) and duplicates
 * collapse, so the list is stable between sign-ins rather than reshuffling.
 */
export function mergeWishlists(
  local: readonly string[],
  server: readonly string[],
): string[] {
  return [...new Set([...server, ...local])];
}
