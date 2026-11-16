import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, typography, radius } from "@event-ops/config";

import { signInWithGoogle } from "../lib/auth";

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGoogleSignIn() {
    try {
      setLoading(true);
      setError("");

      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logoBox}>
          <Ionicons name="radio-outline" size={34} color={colors.accent.cyan} />
        </View>

        <Text style={styles.title}>EventOps</Text>

        <Text style={styles.subtitle}>FIELD OPERATIONS PLATFORM</Text>

        <View style={styles.divider} />

        <Text style={styles.heading}>Command your event.</Text>

        <Text style={styles.description}>
          Manage teams, coordinate operations and stay connected with your event
          team in real time.
        </Text>

        <TouchableOpacity
          style={styles.googleButton}
          onPress={handleGoogleSignIn}
          disabled={loading}
          activeOpacity={0.8}>
          {loading ? (
            <ActivityIndicator color="#090d12" />
          ) : (
            <>
              <Ionicons name="logo-google" size={20} color="#090d12" />
              <Text style={styles.buttonText}>Continue with Google</Text>
            </>
          )}
        </TouchableOpacity>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.footer}>SECURE EVENT OPERATIONS ACCESS</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
    justifyContent: "center",
    padding: spacing[6],
  },
  content: {
    alignItems: "center",
  },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    backgroundColor: "rgba(0, 229, 255, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(0, 229, 255, 0.25)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[5],
  },
  title: {
    fontSize: 34,
    fontWeight: "800",
    color: colors.text.primary,
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 10,
    fontFamily: typography.fontFamily.mono,
    color: colors.accent.cyan,
    letterSpacing: 2,
    marginTop: spacing[2],
  },
  divider: {
    width: 48,
    height: 2,
    backgroundColor: colors.accent.cyan,
    marginVertical: spacing[6],
  },
  heading: {
    fontSize: 23,
    fontWeight: "700",
    color: colors.text.primary,
    textAlign: "center",
  },
  description: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.sm,
    lineHeight: 22,
    textAlign: "center",
    marginTop: spacing[3],
    marginBottom: spacing[8],
  },
  googleButton: {
    width: "100%",
    minHeight: 54,
    backgroundColor: "#ffffff",
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[3],
  },
  buttonText: {
    color: "#090d12",
    fontSize: 15,
    fontWeight: "700",
  },
  error: {
    color: colors.accent.rose,
    textAlign: "center",
    marginTop: spacing[4],
  },
  footer: {
    fontSize: 9,
    fontFamily: typography.fontFamily.mono,
    color: colors.text.dim,
    letterSpacing: 1,
    marginTop: spacing[8],
  },
});
