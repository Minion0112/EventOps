import "../lib/polyfills";

import React, { useEffect, useState } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Session } from "@supabase/supabase-js";

import { colors } from "@event-ops/config";
import { supabase } from "../lib/supabase";

import {
  OrganisationProvider,
  useOrganisation,
} from "../context/OrganisationContext";

function RootNavigator() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const {
    activeOrganisation,
    loading: organisationLoading,
    error,
  } = useOrganisation();

  const router = useRouter();
  const segments = useSegments();

  // Listen for authentication changes
  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      console.log("AUTH EVENT:", event);
      console.log("SESSION EXISTS:", !!session);

      setSession(session);
      setAuthLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        setSession(session);
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Handle authentication and organisation navigation
  useEffect(() => {
    if (authLoading) return;

    const currentRoute = segments[0];
    const inLoginScreen = currentRoute === "login";
    const inAuthCallback = (currentRoute as string) === "auth";
    const inOrganisationFlow =
      currentRoute === "organisations" ||
      currentRoute === "create-organisation";

    console.log("NAVIGATION CHECK:", {
      hasSession: !!session,
      activeOrganisation: activeOrganisation?.name ?? null,
      authLoading,
      organisationLoading,
      currentRoute,
    });

    // User is not authenticated
    if (!session) {
      if (!inLoginScreen && !inAuthCallback) {
        router.replace("/login");
      }
      return;
    }

    // Wait until organisations have loaded
    if (organisationLoading || error) return;

    // Authenticated user should not remain on login or OAuth callback
    if (inLoginScreen || inAuthCallback) {
      if (activeOrganisation) {
        router.replace("/(tabs)");
      } else {
        router.replace("/organisations");
      }
      return;
    }

    // No active organisation: require selection
    if (!activeOrganisation && !inOrganisationFlow) {
      router.replace("/organisations");
      return;
    }

    // Active organisation: allow the user to use the app
    // Organisation screens remain accessible for switching.
    if (activeOrganisation && currentRoute === undefined) {
      router.replace("/(tabs)");
    }
  }, [
    session,
    authLoading,
    organisationLoading,
    activeOrganisation,
    error,
    segments,
    router,
  ]);

  return (
    <>
      <StatusBar style="light" backgroundColor={colors.surface.bg} />

      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: colors.surface.bg,
          },
          animation: "fade",
        }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="organisations" />
        <Stack.Screen name="create-organisation" />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <OrganisationProvider>
        <RootNavigator />
      </OrganisationProvider>
    </SafeAreaProvider>
  );
}
