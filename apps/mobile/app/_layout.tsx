import "../lib/polyfills";

import React, { useEffect, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, View } from "react-native";
import { Stack, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Session } from "@supabase/supabase-js";

import { colors } from "@event-ops/config";
import { getVoiceSession, leaveChannel } from "../lib/livekit";
import { registerForNotifications } from "../lib/notifications";
import { resetTo } from "../lib/navigation";
import { supabase } from "../lib/supabase";

import { NotificationTapHandler } from "../components/NotificationTapHandler";
import { TalkBar } from "../components/TalkBar";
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
  } = useOrganisation();

  const segments = useSegments();

  // Listen for authentication changes
  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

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

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;

    void registerForNotifications(userId);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void registerForNotifications(userId);
    });

    return () => subscription.remove();
  }, [userId]);

  // Never stay in a voice channel after signing out, or after switching, leaving
  // or being removed from its organisation
  const signedOut = !authLoading && !session;
  const organisationId = activeOrganisation?.id;

  useEffect(() => {
    const { channel } = getVoiceSession();
    if (!channel) return;

    if (
      signedOut ||
      (!organisationLoading && organisationId !== channel.organisationId)
    ) {
      void leaveChannel();
    }
  }, [signedOut, organisationLoading, organisationId]);

  // Handle authentication and organisation navigation
  useEffect(() => {
    if (authLoading) return;

    const currentRoute = segments[0];
    const inLoginScreen = currentRoute === "login";
    const inAuthCallback = (currentRoute as string) === "auth";
    const inOrganisationFlow =
      currentRoute === "organisations" ||
      currentRoute === "create-organisation" ||
      currentRoute === "invitations";

    // User is not authenticated
    if (!session) {
      if (!inLoginScreen && !inAuthCallback) {
        resetTo("/login");
      }
      return;
    }

    // Wait until organisations have loaded. If loading failed, carry on to the
    // organisations screen, which shows the error and a retry button.
    if (organisationLoading) return;

    // Authenticated user should not remain on login or OAuth callback
    if (inLoginScreen || inAuthCallback) {
      if (activeOrganisation) {
        resetTo("/(tabs)");
      } else {
        resetTo("/organisations");
      }
      return;
    }

    // No active organisation: require selection
    if (!activeOrganisation && !inOrganisationFlow) {
      resetTo("/organisations");
      return;
    }

    // Active organisation: allow the user to use the app
    // Organisation screens remain accessible for switching.
    if (activeOrganisation && currentRoute === undefined) {
      resetTo("/(tabs)");
    }
  }, [
    session,
    authLoading,
    organisationLoading,
    activeOrganisation,
    segments,
  ]);

  // Cover workspace screens until we know the user belongs there, rather than
  // flashing an empty Overview before redirecting.
  const currentRoute = segments[0] as string | undefined;
  const needsWorkspace = ![
    "login",
    "auth",
    "organisations",
    "create-organisation",
    "invitations",
  ].includes(currentRoute ?? "");
  const showLoader =
    needsWorkspace && (authLoading || !session || !activeOrganisation);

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
        <Stack.Screen name="invitations" />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>

      {session && <TalkBar />}

      {needsWorkspace && !showLoader && <NotificationTapHandler />}

      {showLoader && (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.accent.cyan} />
        </View>
      )}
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

const styles = StyleSheet.create({
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface.bg,
  },
});
