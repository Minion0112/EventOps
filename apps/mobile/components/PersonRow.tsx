import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { getMemberName, type Member } from "../lib/member";

interface PersonRowProps {
  member: Member;
  isMe: boolean;
  color: string;
  /** Icon showing what a tap does. */
  icon?: keyof typeof Ionicons.glyphMap;
  /** What a tap does, for screen readers. */
  actionLabel?: string;
  /** Leave out for a row that cannot be tapped. */
  onPress?: () => void;
}

export function PersonRow({
  member,
  isMe,
  color,
  icon = "ellipsis-vertical",
  actionLabel = "Manage",
  onPress,
}: PersonRowProps) {
  const name = getMemberName(member);

  return (
    <TouchableOpacity
      style={styles.row}
      disabled={!onPress}
      onPress={onPress}
      accessibilityLabel={onPress ? `${actionLabel} ${name}` : undefined}>
      <View style={[styles.avatar, { borderColor: color }]}>
        <Text style={[styles.avatarText, { color }]}>
          {name.charAt(0).toUpperCase()}
        </Text>
      </View>

      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
          {isMe ? " (you)" : ""}
        </Text>
        {member.name && member.email && (
          <Text style={styles.email} numberOfLines={1}>
            {member.email}
          </Text>
        )}
      </View>

      {onPress && <Ionicons name={icon} size={18} color={colors.text.muted} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    marginBottom: spacing[2],
    padding: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontWeight: "700" },
  info: { flex: 1 },
  name: {
    color: colors.text.primary,
    fontSize: typography.fontSize.sm,
    fontWeight: "700",
  },
  email: {
    marginTop: 2,
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
  },
});
