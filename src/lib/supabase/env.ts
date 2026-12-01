const PUBLIC_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

/**
 * Server code may need a different address than the browser: inside Docker,
 * "localhost" is the app container itself, so the server goes through the
 * gateway service instead. SUPABASE_INTERNAL_URL has no NEXT_PUBLIC_ prefix,
 * so it is read at runtime and never reaches the browser bundle.
 */
export const SUPABASE_URL =
  (typeof window === "undefined" ? process.env.SUPABASE_INTERNAL_URL : undefined) || PUBLIC_URL;
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

/**
 * supabase-js names the auth cookie after the URL's hostname (sb-<host>-auth-token).
 * Pin it to the PUBLIC url so browser and server read the same cookie even when
 * they reach Supabase through different addresses. On hosted Supabase this is
 * exactly the default name, so nothing changes there.
 */
export const cookieOptions = PUBLIC_URL
  ? { name: `sb-${new URL(PUBLIC_URL).hostname.split(".")[0]}-auth-token` }
  : undefined;
