import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { colors, spacing, typography, radius } from "@event-ops/config";
import { Ionicons } from "@expo/vector-icons";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  badge?: string;
  isEmergency?: boolean;
  onProfilePress?: () => void;
}

export function ScreenHeader({
  title,
  subtitle,
  badge,
  isEmergency,
  onProfilePress,
}: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.radarContainer}>
          <View
            style={[styles.pulseDot, isEmergency && styles.pulseDotEmergency]}
          />
          <Text style={styles.opsTag}>EVENT OPS // LIVE</Text>
        </View>

        <View style={styles.actions}>
          {badge && (
            <View
              style={[
                styles.badge,
                isEmergency ? styles.badgeEmergency : styles.badgeDefault,
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  isEmergency
                    ? styles.badgeTextEmergency
                    : styles.badgeTextDefault,
                ]}>
                {badge}
              </Text>
            </View>
          )}

          {onProfilePress && (
            <TouchableOpacity
              style={styles.profileButton}
              onPress={onProfilePress}
              activeOpacity={0.7}
              accessibilityLabel="Open profile">
              <Ionicons
                name="person-outline"
                size={19}
                color={colors.accent.cyan}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    backgroundColor: colors.surface.subtle,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[2],
  },
  radarContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  profileButton: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
    alignItems: "center",
    justifyContent: "center",
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.accent.cyan,
  },
  pulseDotEmergency: {
    backgroundColor: colors.accent.rose,
  },
  opsTag: {
    fontSize: typography.fontSize.xs,
    color: colors.text.muted,
    fontFamily: typography.fontFamily.mono,
    letterSpacing: 0.8,
  },
  badge: {
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  badgeDefault: {
    backgroundColor: "rgba(0, 229, 255, 0.12)",
    borderColor: "rgba(0, 229, 255, 0.3)",
  },
  badgeEmergency: {
    backgroundColor: "rgba(244, 63, 94, 0.15)",
    borderColor: "rgba(244, 63, 94, 0.4)",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    fontFamily: typography.fontFamily.mono,
    textTransform: "uppercase",
  },
  badgeTextDefault: {
    color: colors.accent.cyan,
  },
  badgeTextEmergency: {
    color: colors.accent.rose,
  },
  title: {
    fontSize: typography.fontSize["2xl"],
    fontWeight: "700",
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: typography.fontSize.sm,
    color: colors.text.secondary,
    marginTop: 4,
    lineHeight: typography.lineHeight.sm,
  },
});
