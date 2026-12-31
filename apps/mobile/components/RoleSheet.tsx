import React from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@event-ops/config";

export interface RoleOption<Role extends string> {
  role: Role;
  label: string;
  plural: string;
  color: string;
  desc: string;
}

interface RoleSheetProps<Role extends string> {
  /** Name of the person being managed, or null when closed. */
  name: string | null;
  roles: RoleOption<Role>[];
  currentRole: Role | null;
  saving: boolean;
  onSelect: (role: Role) => void;
  removeLabel: string;
  /** Leave out when this person cannot be removed. */
  onRemove?: () => void;
  onClose: () => void;
}

/** Bottom sheet for changing one person's role or removing them. */
export function RoleSheet<Role extends string>({
  name,
  roles,
  currentRole,
  saving,
  onSelect,
  removeLabel,
  onRemove,
  onClose,
}: RoleSheetProps<Role>) {
  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Modal
      visible={name !== null}
      transparent
      animationType="fade"
      onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        {/* Taps inside the sheet must not reach the backdrop and close it. */}
        <Pressable style={styles.sheet}>
          <Text style={styles.title} numberOfLines={1}>
            {name}
          </Text>

          {roles.map(({ role, label, color, desc }) => {
            const current = currentRole === role;

            return (
              <TouchableOpacity
                key={role}
                style={[styles.option, current && { borderColor: color }]}
                disabled={saving || current}
                onPress={() => onSelect(role)}>
                <View style={styles.optionInfo}>
                  <Text style={[styles.label, current && { color }]}>
                    {label}
                  </Text>
                  <Text style={styles.desc}>{desc}</Text>
                </View>
                {current && (
                  <Ionicons name="checkmark" size={20} color={color} />
                )}
              </TouchableOpacity>
            );
          })}

          {onRemove && (
            <TouchableOpacity
              style={styles.button}
              disabled={saving}
              onPress={onRemove}>
              <Text style={styles.removeText}>{removeLabel}</Text>
            </TouchableOpacity>
          )}

          {saving ? (
            <ActivityIndicator
              style={styles.button}
              color={colors.accent.cyan}
            />
          ) : (
            <TouchableOpacity style={styles.button} onPress={close}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.65)",
  },
  sheet: {
    padding: spacing[4],
    paddingBottom: spacing[8],
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: colors.surface.subtle,
  },
  title: {
    marginBottom: spacing[3],
    color: colors.text.primary,
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing[2],
    padding: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  optionInfo: { flex: 1 },
  label: {
    color: colors.text.primary,
    fontSize: typography.fontSize.sm,
    fontWeight: "700",
  },
  desc: {
    marginTop: 2,
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
  },
  button: { marginTop: spacing[2], padding: spacing[3], alignItems: "center" },
  removeText: { color: colors.accent.rose, fontWeight: "700" },
  closeText: { color: colors.text.secondary, fontWeight: "700" },
});
