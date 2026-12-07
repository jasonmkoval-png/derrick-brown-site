/**
 * Random ids for mock records. crypto.randomUUID only exists on secure pages
 * (https or localhost), so fall back when testing on a phone over the local
 * network (http://192.168…). Supabase will generate real ids later.
 */
export function newId(prefix = ""): string {
  const c = globalThis.crypto;
  const raw =
    c && typeof c.randomUUID === "function"
      ? c.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random()
          .toString(36)
          .slice(2, 10)}`;
  return prefix ? `${prefix}_${raw}` : raw;
}
