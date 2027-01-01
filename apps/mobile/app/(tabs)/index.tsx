import React, { useCallback, useState } from "react";
import { useOrganisation } from "../../context/OrganisationContext";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, typography, radius } from "@event-ops/config";
import { ScreenHeader } from "../../components/ScreenHeader";
import { signOut } from "../../lib/auth";
import { getAnnouncements } from "../../lib/announcement";
import { getEmergencies, needsHelp } from "../../lib/emergency";
import { getOrganisationEvents, type Event } from "../../lib/event";
import { useLiveData } from "../../lib/useLiveData";

interface ModuleLink {
  title: string;
  route: string;
  /** Whether the module works yet, or is still a placeholder. */
  ready?: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  isEmergency?: boolean;
  desc: string;
}

const MODULES: ModuleLink[] = [
  {
    title: "Digital Walkie-Talkie",
    route: "/(tabs)/walkie-talkie",
    ready: true,
    icon: "radio-outline",
    desc: "Push-to-talk voice channels & private links.",
  },
  {
    title: "Live Event Updates",
    route: "/(tabs)/updates",
    ready: true,
    icon: "megaphone-outline",
    desc: "Central broadcast feed & department updates.",
  },
  {
    title: "Task Management",
    route: "/(tabs)/tasks",
    ready: true,
    icon: "checkbox-outline",
    desc: "Active task dispatches & blocker tracking.",
  },
  {
    title: "Events",
    route: "/event",
    ready: true,
    icon: "calendar-outline",
    desc: "Create events and manage their details & status.",
  },
  {
    title: "Team & Roles",
    route: "/(tabs)/teams",
    ready: true,
    icon: "people-outline",
    desc: "Members, their roles & who can manage.",
  },
  {
    title: "Inventory & Resources",
    route: "/(tabs)/inventory",
    icon: "cube-outline",
    desc: "Hardware checkout & resource requests.",
  },
  {
    title: "Emergency Help",
    route: "/(tabs)/help",
    ready: true,
    icon: "alert-circle-outline",
    isEmergency: true,
    desc: "Alert everyone & see who is responding.",
  },
];

/** The live event, or else the next upcoming one. Events arrive by start date. */
function pickCurrentEvent(events: Event[]): Event | null {
  return (
    events.find((event) => event.status === "live") ??
    events.find((event) => event.status === "upcoming") ??
    null
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();
  const organisationId = activeOrganisation?.id;
  // undefined = not loaded (or failed), null = nothing live or upcoming
  const [currentEvent, setCurrentEvent] = useState<Event | null | undefined>();

  useFocusEffect(
    useCallback(() => {
      if (!organisationId) return;

      let cancelled = false;

      getOrganisationEvents(organisationId)
        .then((events) => {
          if (!cancelled) setCurrentEvent(pickCurrentEvent(events));
        })
        .catch((err) => console.warn("Overview event load failed:", err));

      return () => {
        cancelled = true;
      };
    }, [organisationId]),
  );

  const loadUnread = useCallback(async () => {
    if (!organisationId) return 0;

    const announcements = await getAnnouncements(organisationId);
    return announcements.filter((item) => item.isUnread).length;
  }, [organisationId]);
  const { data: unreadCount = 0 } = useLiveData(
    "announcements",
    organisationId,
    loadUnread,
  );

  const loadEmergencies = useCallback(async () => {
    if (!organisationId) return 0;

    return (await getEmergencies(organisationId)).filter(needsHelp).length;
  }, [organisationId]);
  const { data: emergencyCount = 0 } = useLiveData(
    "emergencies",
    organisationId,
    loadEmergencies,
  );

  function getBadge(mod: ModuleLink): string {
    if (mod.route === "/(tabs)/updates" && unreadCount > 0) {
      return `${unreadCount} NEW`;
    }
    if (mod.route === "/(tabs)/help" && emergencyCount > 0) {
      return `${emergencyCount} NEED HELP`;
    }
    return mod.ready ? "READY" : "COMING SOON";
  }

  async function handleSignOut() {
    const { error } = await signOut();

    if (error) {
      Alert.alert("Sign out failed", error.message);
    }
  }
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Field Operations"
        subtitle="Live Event Command Center"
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
      <View
        style={{
          marginHorizontal: spacing[4],
          marginTop: spacing[3],
          flexDirection: "row",
          justifyContent: "flex-end",
          gap: 10,
        }}>
        <TouchableOpacity
          style={{
            padding: 10,
            backgroundColor: colors.surface.card,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border.subtle,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
          onPress={() => router.push("/invitations")}>
          <Ionicons name="mail-outline" size={18} color={colors.accent.cyan} />
          <Text style={{ color: colors.text.primary }}>Invitations</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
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
          <Ionicons
            name="person-outline"
            size={18}
            color={colors.accent.cyan}
          />
          <Text style={{ color: colors.text.primary }}>My Profile</Text>
        </TouchableOpacity>
      </View>
      {/* Current event */}
      <TouchableOpacity
        style={styles.stateBanner}
        activeOpacity={0.75}
        onPress={() =>
          currentEvent
            ? router.push({
                pathname: "/event-details",
                params: { eventId: currentEvent.id },
              })
            : router.push("/event")
        }>
        <View style={styles.stateRow}>
          <Text style={styles.stateLabel}>
            {currentEvent?.status === "upcoming" ? "NEXT EVENT" : "EVENT"}
          </Text>
          <Text style={styles.stateValue} numberOfLines={1}>
            {currentEvent
              ? currentEvent.name
              : currentEvent === null
                ? "No live or upcoming event"
                : "—"}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.stateRow}>
          <Text style={styles.stateLabel}>STATUS</Text>
          <View style={styles.statusRow}>
            {currentEvent && <View style={styles.statusDot} />}
            <Text style={styles.statusText}>
              {currentEvent ? currentEvent.status.toUpperCase() : "VIEW EVENTS"}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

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
                    {getBadge(mod)}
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
