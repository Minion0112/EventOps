import { createClient } from "@supabase/supabase-js";

/** Browser version: finishes signing in when Google sends the user back. */
export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  },
);

/** ID of the signed-in user, from the saved session. */
export async function getMyId(): Promise<string> {
  const { data } = await supabase.auth.getSession();

  if (!data.session) throw new Error("You must be signed in.");
  return data.session.user.id;
}
