/**
 * Supabase Backend Configuration Schema and Contract.
 *
 * NOTE: For Stage 0, this module defines the client configuration contract
 * and environment variable bindings. Production database tables, RLS policies,
 * and live authentication clients will be initialized in Stage 1.
 */

export interface SupabaseClientConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface SupabaseAdminConfig extends SupabaseClientConfig {
  supabaseServiceRoleKey: string;
}

/**
 * Validates and retrieves the client-safe Supabase configuration.
 * Safe for use in browser and mobile runtimes.
 */
export function getSupabaseClientConfig(): SupabaseClientConfig {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    '';

  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  return {
    supabaseUrl: url,
    supabaseAnonKey: anonKey,
  };
}

/**
 * Validates whether the Supabase client environment variables are provided.
 * Does not throw; allows UI to show clean setup/unconfigured state.
 */
export function isSupabaseConfigured(): boolean {
  const config = getSupabaseClientConfig();
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}
