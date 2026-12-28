import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, typography, radius } from "@event-ops/config";
import { getMyProfile, updateMyProfile } from "../lib/profile";
import type { UserProfile } from "@event-ops/shared";
import { supabase } from "../lib/supabase";

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      try {
        setLoading(true);
        setError("");

        const result = await getMyProfile();

        if (mounted) {
          setProfile(result);
          setFullName(result.fullName ?? "");
        }
      } catch (err) {
        console.error("PROFILE LOAD ERROR:", err);
        if (mounted) {
          setError("Unable to load your profile. Please try again.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      mounted = false;
    };
  }, []);

  async function handleSave() {
    const trimmedName = fullName.trim();

    if (!trimmedName) {
      Alert.alert("Name required", "Please enter your full name.");
      return;
    }

    if (!profile) return;

    try {
      setSaving(true);

      const updatedProfile = await updateMyProfile({
        fullName: trimmedName,
        avatarUrl: profile.avatarUrl,
      });

      setProfile(updatedProfile);
      setFullName(updatedProfile.fullName ?? "");
      setEditing(false);

      Alert.alert("Profile updated", "Your changes have been saved.");
    } catch (err) {
      console.error("PROFILE UPDATE ERROR:", err);
      Alert.alert(
        "Update failed",
        "Could not save your profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleCancelEdit() {
    setFullName(profile?.fullName ?? "");
    setEditing(false);
  }

  async function handleSignOut() {
    Alert.alert("Sign out", "Are you sure you want to sign out of Event Ops?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.auth.signOut();

          // The root layout returns to login once the session is gone.
          if (error) Alert.alert("Sign out failed", error.message);
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.accent.cyan} />
        <Text style={styles.loadingText}>LOADING PROFILE...</Text>
      </View>
    );
  }

  if (error || !profile) {
    return (
      <View style={styles.centered}>
        <Ionicons
          name="alert-circle-outline"
          size={42}
          color={colors.accent.rose}
        />
        <Text style={styles.errorText}>{error || "Profile not found."}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.replace("/profile")}>
          <Text style={styles.retryText}>TRY AGAIN</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      {/* Header */}
      <View style={[styles.header, { marginTop: insets.top }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={21} color={colors.text.primary} />
        </TouchableOpacity>

        <View>
          <Text style={styles.headerTitle}>MY PROFILE</Text>
          <Text style={styles.headerSubtitle}>ACCOUNT SETTINGS</Text>
        </View>
      </View>

      {/* Profile identity */}
      <View style={styles.identityCard}>
        <View style={styles.avatarContainer}>
          {profile.avatarUrl ? (
            <Image source={{ uri: profile.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Ionicons name="person" size={42} color={colors.accent.cyan} />
            </View>
          )}
          <View style={styles.onlineIndicator} />
        </View>

        <Text style={styles.profileName}>
          {profile.fullName || "Event Ops User"}
        </Text>
        <Text style={styles.profileEmail}>{profile.email}</Text>

        <View style={styles.accountBadge}>
          <Ionicons
            name="shield-checkmark-outline"
            size={13}
            color={colors.accent.cyan}
          />
          <Text style={styles.accountBadgeText}>AUTHENTICATED ACCOUNT</Text>
        </View>
      </View>

      {/* Personal information */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>PERSONAL INFORMATION</Text>

        <View style={styles.infoCard}>
          <Text style={styles.fieldLabel}>FULL NAME</Text>

          {editing ? (
            <TextInput
              style={styles.nameInput}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Enter your full name"
              placeholderTextColor={colors.text.muted}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={100}
            />
          ) : (
            <Text style={styles.fieldValue}>
              {profile.fullName || "Not provided"}
            </Text>
          )}

          <View style={styles.fieldDivider} />

          <Text style={styles.fieldLabel}>EMAIL ADDRESS</Text>
          <View style={styles.emailRow}>
            <Text style={styles.fieldValue}>{profile.email}</Text>
            <Ionicons
              name="lock-closed-outline"
              size={15}
              color={colors.text.muted}
            />
          </View>
          <Text style={styles.fieldHint}>
            Email is managed by your Google account.
          </Text>
        </View>
      </View>

      {/* Edit actions */}
      <View style={styles.section}>
        {editing ? (
          <View style={styles.editActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancelEdit}
              disabled={saving}>
              <Text style={styles.cancelText}>CANCEL</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSave}
              disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#07080a" />
              ) : (
                <>
                  <Ionicons name="checkmark" size={17} color="#07080a" />
                  <Text style={styles.saveText}>SAVE CHANGES</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => setEditing(true)}
            activeOpacity={0.7}>
            <Ionicons
              name="create-outline"
              size={18}
              color={colors.accent.cyan}
            />
            <Text style={styles.editButtonText}>EDIT PROFILE</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Account actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ACCOUNT</Text>

        <TouchableOpacity
          style={styles.signOutButton}
          onPress={handleSignOut}
          activeOpacity={0.7}>
          <Ionicons
            name="log-out-outline"
            size={19}
            color={colors.accent.rose}
          />
          <Text style={styles.signOutText}>SIGN OUT</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footer}>EVENT OPS // FIELD OPERATIONS SYSTEM</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
  },
  content: {
    paddingBottom: spacing[12],
  },
  centered: {
    flex: 1,
    backgroundColor: colors.surface.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing[6],
    gap: spacing[3],
  },
  loadingText: {
    color: colors.text.muted,
    fontSize: 11,
    fontFamily: typography.fontFamily.mono,
    letterSpacing: 1,
  },
  errorText: {
    color: colors.text.secondary,
    textAlign: "center",
    fontSize: typography.fontSize.sm,
  },
  retryButton: {
    padding: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
  retryText: {
    color: colors.accent.cyan,
    fontWeight: "700",
    fontSize: 11,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[5],
    paddingBottom: spacing[4],
    backgroundColor: colors.surface.subtle,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: colors.text.primary,
    fontSize: typography.fontSize.lg,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    color: colors.text.muted,
    fontSize: 10,
    fontFamily: typography.fontFamily.mono,
    marginTop: 3,
    letterSpacing: 1,
  },
  identityCard: {
    alignItems: "center",
    margin: spacing[4],
    paddingVertical: spacing[6],
    paddingHorizontal: spacing[4],
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: spacing[3],
  },
  avatar: {
    width: 94,
    height: 94,
    borderRadius: 47,
    borderWidth: 2,
    borderColor: colors.accent.cyan,
  },
  avatarFallback: {
    width: 94,
    height: 94,
    borderRadius: 47,
    backgroundColor: "rgba(0, 229, 255, 0.1)",
    borderWidth: 2,
    borderColor: colors.accent.cyan,
    alignItems: "center",
    justifyContent: "center",
  },
  onlineIndicator: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.accent.cyan,
    borderWidth: 2,
    borderColor: colors.surface.card,
  },
  profileName: {
    color: colors.text.primary,
    fontSize: typography.fontSize.xl,
    fontWeight: "800",
    marginTop: spacing[2],
  },
  profileEmail: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.sm,
    marginTop: 5,
  },
  accountBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing[3],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.full,
    backgroundColor: "rgba(0, 229, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(0, 229, 255, 0.2)",
  },
  accountBadgeText: {
    color: colors.accent.cyan,
    fontSize: 9,
    fontFamily: typography.fontFamily.mono,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  section: {
    marginHorizontal: spacing[4],
    marginTop: spacing[3],
  },
  sectionTitle: {
    color: colors.text.muted,
    fontSize: 10,
    fontFamily: typography.fontFamily.mono,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: spacing[3],
  },
  infoCard: {
    padding: spacing[4],
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  fieldLabel: {
    color: colors.text.muted,
    fontSize: 10,
    fontFamily: typography.fontFamily.mono,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginBottom: spacing[2],
  },
  fieldValue: {
    color: colors.text.primary,
    fontSize: typography.fontSize.md,
    fontWeight: "600",
  },
  nameInput: {
    color: colors.text.primary,
    fontSize: typography.fontSize.md,
    fontWeight: "600",
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    backgroundColor: colors.surface.subtle,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
  fieldDivider: {
    height: 1,
    backgroundColor: colors.border.subtle,
    marginVertical: spacing[4],
  },
  emailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fieldHint: {
    color: colors.text.muted,
    fontSize: 10,
    marginTop: spacing[2],
  },
  editButton: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
    backgroundColor: "rgba(0, 229, 255, 0.06)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
  },
  editButtonText: {
    color: colors.accent.cyan,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  editActions: {
    flexDirection: "row",
    gap: spacing[3],
  },
  cancelButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    color: colors.text.secondary,
    fontSize: 11,
    fontWeight: "700",
  },
  saveButton: {
    flex: 1.5,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.accent.cyan,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
  },
  saveText: {
    color: "#07080a",
    fontSize: 11,
    fontWeight: "800",
  },
  signOutButton: {
    minHeight: 50,
    paddingHorizontal: spacing[4],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.3)",
    backgroundColor: "rgba(244, 63, 94, 0.06)",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
  },
  signOutText: {
    color: colors.accent.rose,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  footer: {
    color: colors.text.dim,
    fontSize: 9,
    fontFamily: typography.fontFamily.mono,
    textAlign: "center",
    marginTop: spacing[6],
    letterSpacing: 0.6,
  },
});
