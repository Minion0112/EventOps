import React, { useState } from "react";
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { getMemberName, searchMembers, type Member } from "../lib/member";
import { PersonRow } from "./PersonRow";

interface PersonPickerProps {
  label: string;
  /** The chosen person, who may no longer be among `people`. */
  selected: Member | null;
  /** Who can be chosen. */
  people: Member[];
  /** Says who is listed, such as "Everyone" or a department's name. */
  listName: string;
  onChange: (userId: string | null) => void;
  /** Shown while nobody is chosen. */
  placeholder?: string;
  disabled?: boolean;
}

/** A dropdown that opens a searchable list of people. */
export function PersonPicker({
  label,
  selected,
  people,
  listName,
  onChange,
  placeholder = "Nobody yet",
  disabled = false,
}: PersonPickerProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  const choose = (userId: string | null) => {
    onChange(userId);
    close();
  };

  const selectedName = selected ? getMemberName(selected) : placeholder;

  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={styles.button}
        disabled={disabled}
        onPress={() => setOpen(true)}
        accessibilityLabel={`${label}: ${selectedName}`}>
        <Text
          style={[styles.buttonText, !selected && styles.muted]}
          numberOfLines={1}>
          {selectedName}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.text.muted} />
      </TouchableOpacity>

      {/* Translucent so Android, like iOS, leaves the top inset to us. */}
      <Modal
        visible={open}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={close}>
        <View style={[styles.sheet, { paddingTop: insets.top + spacing[4] }]}>
          <View style={styles.header}>
            <Text style={styles.heading} numberOfLines={1}>
              {listName} ({people.length})
            </Text>
            <TouchableOpacity onPress={close}>
              <Text style={styles.link}>Cancel</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.search}>
            <Ionicons name="search" size={18} color={colors.text.muted} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search by name or email"
              placeholderTextColor={colors.text.muted}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {query !== "" && (
              <TouchableOpacity
                onPress={() => setQuery("")}
                accessibilityLabel="Clear search">
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={colors.text.muted}
                />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={searchMembers(people, query)}
            keyExtractor={(member) => member.userId}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: insets.bottom + spacing[4] }}
            ListHeaderComponent={
              selected ? (
                <TouchableOpacity
                  style={styles.unassign}
                  onPress={() => choose(null)}>
                  <Text style={styles.link}>Unassign {selectedName}</Text>
                </TouchableOpacity>
              ) : null
            }
            ListEmptyComponent={
              <Text style={styles.empty}>
                {people.length === 0
                  ? `Nobody is in ${listName} yet. An owner or admin can add people from the Team screen.`
                  : `Nobody in this list matches "${query.trim()}".`}
              </Text>
            }
            renderItem={({ item }) => {
              const isSelected = item.userId === selected?.userId;

              return (
                <PersonRow
                  member={item}
                  isMe={false}
                  color={isSelected ? colors.accent.cyan : colors.text.secondary}
                  icon={isSelected ? "checkmark-circle" : "chevron-forward"}
                  actionLabel="Assign to"
                  onPress={() => choose(item.userId)}
                />
              );
            }}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    marginTop: spacing[6],
    marginBottom: spacing[2],
    color: colors.text.secondary,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  buttonText: { flex: 1, color: colors.text.primary },
  muted: { color: colors.text.muted },
  sheet: {
    flex: 1,
    paddingHorizontal: spacing[4],
    backgroundColor: colors.surface.bg,
  },
  header: { flexDirection: "row", alignItems: "center", gap: spacing[3] },
  heading: {
    flex: 1,
    color: colors.text.primary,
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
  },
  link: { color: colors.accent.cyan, fontWeight: "700" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    marginVertical: spacing[4],
    paddingHorizontal: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.card,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing[3],
    color: colors.text.primary,
  },
  unassign: { paddingBottom: spacing[4] },
  empty: {
    marginTop: spacing[6],
    textAlign: "center",
    color: colors.text.muted,
  },
});
