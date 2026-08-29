/**
 * Fallback wrapper for server data reads. Swallows real failures (DB unavailable,
 * pre-migration) so a section degrades instead of the page crashing — but ALWAYS
 * rethrows Next's dynamic-rendering signal, which is how a route is correctly marked
 * dynamic during a prerender attempt.
 */
export function isDynamicServerError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    (error as { digest?: string }).digest === "DYNAMIC_SERVER_USAGE"
  );
}

export async function safeQuery<T>(
  promise: Promise<T>,
  fallback: T,
  label: string,
): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (isDynamicServerError(error)) throw error;
    console.error(`${label} unavailable`, error);
    return fallback;
  }
}
