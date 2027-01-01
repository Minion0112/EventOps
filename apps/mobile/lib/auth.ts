import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { unregisterFromNotifications } from "./notifications";
import { supabase } from "./supabase";

export async function signInWithGoogle(): Promise<boolean> {
  const redirectTo = AuthSession.makeRedirectUri({
    scheme: "eventops",
    path: "auth/callback",
  });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) {
    throw error;
  }

  if (!data.url) {
    throw new Error("Google authentication URL was not returned.");
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type !== "success") {
    return false;
  }

  const callbackUrl = new URL(result.url);

  const errorDescription = callbackUrl.searchParams.get("error_description");

  if (errorDescription) {
    throw new Error(errorDescription);
  }

  const code = callbackUrl.searchParams.get("code");
  if (!code) {
    throw new Error("Authentication code was not returned.");
  }

  const { error: sessionError } =
    await supabase.auth.exchangeCodeForSession(code);
  if (sessionError) {
    throw sessionError;
  }

  return true;
}

export async function signOut() {
  // Needs the session, so it has to come first.
  await unregisterFromNotifications();
  return supabase.auth.signOut();
}
