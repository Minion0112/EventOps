import React from "react";
import { useOrganisation } from "../../context/OrganisationContext";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, typography, radius } from "@event-ops/config";
import { ScreenHeader } from "../../components/ScreenHeader";
import { supabase } from "../../lib/supabase";

interface ModuleLink {
  title: string;
  route: string;
  stage: string;
  icon: keyof typeof Ionicons.glyphMap;
  isEmergency?: boolean;
  desc: string;
}

const MODULES: ModuleLink[] = [
  {
    title: "Digital Walkie-Talkie",
    route: "/(tabs)/walkie-talkie",
    stage: "Stage 2",
    icon: "radio-outline",
    desc: "Push-to-talk voice channels & private links.",
  },
  {
    title: "Live Event Updates",
    route: "/(tabs)/updates",
    stage: "Stage 5",
    icon: "megaphone-outline",
    desc: "Central broadcast feed & department updates.",
  },
  {
    title: "Task Management",
    route: "/(tabs)/tasks",
    stage: "Stage 4",
    icon: "checkbox-outline",
    desc: "Active task dispatches & blocker tracking.",
  },
  {
    title: "Event Schedule",
    route: "/event",
    stage: "Stage 6",
    icon: "calendar-outline",
    desc: "Multi-stage timetable & session tracking.",
  },
  {
    title: "Teams & Hierarchy",
    route: "/(tabs)/teams",
    stage: "Stage 3",
    icon: "people-outline",
    desc: "Department leads & volunteer rosters.",
  },
  {
    title: "Inventory & Resources",
    route: "/(tabs)/inventory",
    stage: "Stage 7",
    icon: "cube-outline",
    desc: "Hardware checkout & resource requests.",
  },
  {
    title: "Emergency Help",
    route: "/(tabs)/help",
    stage: "Stage 8",
    icon: "alert-circle-outline",
    isEmergency: true,
    desc: "One-tap critical assistance & lead escalation.",
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();
  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("SIGN OUT ERROR:", error.message);
    }
  }
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Field Operations"
        subtitle="Live Event Command Center"
        badge="Stage 0"
        onProfilePress={() => router.push("/profile")}
      />
      <TouchableOpacity
        style={styles.organisationSelector}
        onPress={() => router.push("/organisations")}
        activeOpacity={0.75}>
        <View style={styles.organisationIcon}>
          <Ionicons
            name="business-outline"
            size={19}
            color={colors.accent.cyan}
          />
        </View>

        <View style={styles.organisationInfo}>
          <Text style={styles.organisationLabel}>ACTIVE ORGANISATION</Text>
          <Text style={styles.organisationName} numberOfLines={1}>
            {activeOrganisation?.name || "Select Organisation"}
          </Text>
        </View>

        <View style={styles.switchOrganisation}>
          <Text style={styles.switchText}>SWITCH</Text>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={colors.accent.cyan}
          />
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={{
          marginHorizontal: spacing[4],
          marginTop: spacing[3],
          alignSelf: "flex-end",
          padding: 10,
          backgroundColor: colors.surface.card,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border.subtle,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
        onPress={() => router.push("/profile")}>
        <Ionicons name="person-outline" size={18} color={colors.accent.cyan} />
        <Text style={{ color: colors.text.primary }}>My Profile</Text>
      </TouchableOpacity>
      {/* Operational State Banner */}
      <View style={styles.stateBanner}>
        <View style={styles.stateRow}>
          <Text style={styles.stateLabel}>EVENT</Text>
          <Text style={styles.stateValue}>GLOBAL DEMO EVENT 2026</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.stateRow}>
          <Text style={styles.stateLabel}>STATUS</Text>
          <View style={styles.statusRow}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>FOUNDATION READY</Text>
          </View>
        </View>
      </View>

      {/* Module Navigation Grid */}
      <View style={styles.section}>
        <Text style={styles.sectionHeader}>OPERATIONAL MODULES</Text>
        <View style={styles.grid}>
          {MODULES.map((mod) => (
            <TouchableOpacity
              key={mod.route}
              style={[styles.card, mod.isEmergency && styles.emergencyCard]}
              onPress={() => router.push(mod.route as any)}
              activeOpacity={0.7}>
              <View style={styles.cardTop}>
                <View
                  style={[
                    styles.iconBox,
                    mod.isEmergency
                      ? styles.emergencyIconBox
                      : styles.defaultIconBox,
                  ]}>
                  <Ionicons
                    name={mod.icon}
                    size={20}
                    color={
                      mod.isEmergency ? colors.accent.rose : colors.accent.cyan
                    }
                  />
                </View>
                <View
                  style={[
                    styles.stageBadge,
                    mod.isEmergency
                      ? styles.emergencyBadge
                      : styles.defaultBadge,
                  ]}>
                  <Text
                    style={[
                      styles.stageText,
                      mod.isEmergency
                        ? styles.emergencyText
                        : styles.defaultText,
                    ]}>
                    {mod.stage}
                  </Text>
                </View>
              </View>

              <Text style={styles.cardTitle}>{mod.title}</Text>
              <Text style={styles.cardDesc}>{mod.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <TouchableOpacity onPress={handleSignOut}>
        <Text style={{ color: "#ff6b6b", padding: 12 }}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  organisationSelector: {
    marginHorizontal: spacing[4],
    marginTop: spacing[3],
    marginBottom: spacing[2],
    padding: spacing[3],
    backgroundColor: colors.surface.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    flexDirection: "row",
    alignItems: "center",
  },

  organisationIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: "rgba(0, 229, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },

  organisationInfo: {
    flex: 1,
    marginLeft: spacing[3],
  },

  organisationLabel: {
    fontSize: 9,
    fontFamily: typography.fontFamily.mono,
    color: colors.text.muted,
    letterSpacing: 0.8,
  },

  organisationName: {
    fontSize: typography.fontSize.sm,
    fontWeight: "700",
    color: colors.text.primary,
    marginTop: 4,
  },

  switchOrganisation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  switchText: {
    fontSize: 9,
    fontWeight: "700",
    color: colors.accent.cyan,
    letterSpacing: 0.5,
  },
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
  },
  content: {
    paddingBottom: spacing[12],
  },
  stateBanner: {
    margin: spacing[4],
    padding: spacing[3],
    backgroundColor: colors.surface.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stateRow: {
    flex: 1,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border.subtle,
    marginHorizontal: spacing[3],
  },
  stateLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.mono,
    color: colors.text.muted,
    letterSpacing: 0.5,
  },
  stateValue: {
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
    color: colors.text.primary,
    marginTop: 2,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.accent.cyan,
  },
  statusText: {
    fontSize: typography.fontSize.xs,
    fontFamily: typography.fontFamily.mono,
    fontWeight: "700",
    color: colors.accent.cyan,
  },
  section: {
    paddingHorizontal: spacing[4],
    marginTop: spacing[2],
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: "700",
    fontFamily: typography.fontFamily.mono,
    color: colors.text.dim,
    letterSpacing: 0.8,
    marginBottom: spacing[3],
  },
  grid: {
    gap: spacing[3],
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing[4],
  },
  emergencyCard: {
    borderColor: "rgba(244, 63, 94, 0.4)",
    backgroundColor: "rgba(244, 63, 94, 0.06)",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[2],
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  defaultIconBox: {
    backgroundColor: "rgba(0, 229, 255, 0.1)",
  },
  emergencyIconBox: {
    backgroundColor: "rgba(244, 63, 94, 0.15)",
  },
  stageBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  defaultBadge: {
    backgroundColor: "rgba(0, 229, 255, 0.08)",
    borderColor: "rgba(0, 229, 255, 0.25)",
  },
  emergencyBadge: {
    backgroundColor: "rgba(244, 63, 94, 0.12)",
    borderColor: "rgba(244, 63, 94, 0.35)",
  },
  stageText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.mono,
    fontWeight: "700",
  },
  defaultText: {
    color: colors.accent.cyan,
  },
  emergencyText: {
    color: colors.accent.rose,
  },
  cardTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: "700",
    color: colors.text.primary,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: typography.fontSize.xs,
    color: colors.text.secondary,
    lineHeight: 16,
  },
});
