export interface SupabasePublicEnv {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

export function getSupabasePublicEnv(): SupabasePublicEnv {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  return {
    url,
    anonKey,
    isConfigured: url.length > 0 && anonKey.length > 0,
  };
}
