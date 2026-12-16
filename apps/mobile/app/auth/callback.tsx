import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { colors } from "@event-ops/config";
import { supabase } from "../../lib/supabase";

/**
 * Handles `eventops://auth/callback` deep links during Google OAuth.
 * `RootNavigator` in `app/_layout.tsx` navigates away as soon as the session
 * and organisation context finish loading; the fallback timer returns to login
 * if a stale deep link arrives without a valid session.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
      }
    }, 4000);

    return () => clearTimeout(timer);
  }, [router]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.accent.cyan} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
