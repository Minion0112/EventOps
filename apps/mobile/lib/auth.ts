import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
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
  console.log("BROWSER RESULT TYPE:", result.type);

  if (result.type !== "success") {
    console.log("GOOGLE LOGIN CANCELLED OR DISMISSED");
    return false;
  }

  console.log("CALLBACK URL RECEIVED:", result.url);

  if (result.type !== "success") {
    return false;
  }

  const callbackUrl = new URL(result.url);

  const errorDescription = callbackUrl.searchParams.get("error_description");

  if (errorDescription) {
    throw new Error(errorDescription);
  }

  const code = callbackUrl.searchParams.get("code");
  console.log("AUTHORIZATION CODE RECEIVED:", !!code);
  if (!code) {
    throw new Error("Authentication code was not returned.");
  }

  const { data: sessionData, error: sessionError } =
    await supabase.auth.exchangeCodeForSession(code);
  console.log("SESSION EXCHANGE SUCCESSFUL:", !!sessionData.session);
  if (sessionError) {
    console.error("SESSION EXCHANGE ERROR:", sessionError.message);
    throw sessionError;
  }

  console.log(
    "SESSION CREATED:",
    !!sessionData.session,
    "USER:",
    !!sessionData.session?.user,
  );

  return true;
}
