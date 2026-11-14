/**
 * Supabase API keys for Edge Functions.
 *
 * Supabase injects the new keys as JSON maps keyed by name:
 *   SUPABASE_SECRET_KEYS       -> { "default": "sb_secret_..." }
 *   SUPABASE_PUBLISHABLE_KEYS  -> { "default": "sb_publishable_..." }
 *
 * Always prefer these. The legacy JWT keys (SUPABASE_SERVICE_ROLE_KEY /
 * SUPABASE_ANON_KEY) are read only if the new keys are missing, so the
 * project keeps working once the legacy keys are deactivated.
 * Never log or return the values.
 */
function readNamedKey(envName: string, keyName = "default"): string | undefined {
  const raw = Deno.env.get(envName);
  if (!raw) return undefined;
  try {
    const value = (JSON.parse(raw) as Record<string, unknown>)?.[keyName];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Server-only admin key (bypasses RLS). */
export function getSecretKey(): string {
  return readNamedKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

/** Public, RLS-bound key used for user-scoped and anonymous clients. */
export function getPublishableKey(): string {
  return (
    readNamedKey("SUPABASE_PUBLISHABLE_KEYS") ??
    Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    ""
  );
}
