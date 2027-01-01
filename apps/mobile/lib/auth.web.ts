import { unregisterFromNotifications } from "./notifications";
import { supabase } from "./supabase";

/** Leaves for Google's page, which returns to `/auth/callback`. */
export async function signInWithGoogle(): Promise<boolean> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      // Otherwise a shared device signs in the last person without asking.
      queryParams: { prompt: "select_account" },
    },
  });

  if (error) throw error;
  return true;
}

export async function signOut() {
  // Needs the session, so it has to come first.
  await unregisterFromNotifications();
  return supabase.auth.signOut();
}
