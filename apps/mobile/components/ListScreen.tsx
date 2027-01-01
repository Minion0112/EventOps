import React from "react";
import {
  ActivityIndicator,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { ScreenHeader } from "./ScreenHeader";

interface ListScreenProps<T> {
  title: string;
  subtitle?: string;
  /** Leave out while loading. Empty sections are hidden. */
  sections?: { title: string; data: T[] }[];
  renderItem: (item: T) => React.ReactElement;
  emptyText: string;
  error: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  /** Main button above the list. */
  action?: { label: string; onPress: () => void };
  /** Extra controls above the list, such as filters. */
  controls?: React.ReactNode;
}

/** Tab screen showing a grouped list with loading, error and empty states. */
export function ListScreen<T extends { id: string }>({
  title,
  subtitle,
  sections,
  renderItem,
  emptyText,
  error,
  refreshing,
  onRefresh,
  action,
  controls,
}: ListScreenProps<T>) {
  return (
    <SectionList
      style={styles.container}
      contentContainerStyle={styles.content}
      sections={(sections ?? []).filter((section) => section.data.length > 0)}
      keyExtractor={(item) => item.id}
      stickySectionHeadersEnabled={false}
      // Buttons respond to the first touch while the keyboard is open.
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent.cyan}
        />
      }
      ListHeaderComponent={
        <>
          <ScreenHeader title={title} subtitle={subtitle} />
          {controls}
          {action && (
            <TouchableOpacity style={styles.action} onPress={action.onPress}>
              <Text style={styles.actionText}>{action.label}</Text>
            </TouchableOpacity>
          )}
          {error && (
            <View style={styles.notice}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={onRefresh}>
                <Text style={styles.actionText}>Try again</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
      }
      ListEmptyComponent={
        sections ? (
          <Text style={styles.empty}>{emptyText}</Text>
        ) : error ? null : (
          <ActivityIndicator style={styles.loading} color={colors.accent.cyan} />
        )
      }
      renderSectionHeader={({ section }) => (
        <Text style={styles.sectionTitle}>
          {section.title} ({section.data.length})
        </Text>
      )}
      renderItem={({ item }) => <View style={styles.item}>{renderItem(item)}</View>}
    />
  );
}

/** Row of two or more filters, one active at a time. */
export function Segments<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segments}>
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <TouchableOpacity
            key={option.value}
            style={[styles.segment, selected && styles.segmentSelected]}
            onPress={() => onChange(option.value)}
            accessibilityState={{ selected }}>
            <Text
              style={[styles.segmentText, selected && styles.segmentTextSelected]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface.bg },
  content: { paddingBottom: spacing[8] },
  action: {
    marginHorizontal: spacing[4],
    marginTop: spacing[4],
    padding: spacing[3],
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
  actionText: { color: colors.accent.cyan, fontWeight: "700" },
  notice: {
    margin: spacing[4],
    padding: spacing[4],
    gap: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  errorText: { color: colors.accent.rose, fontSize: typography.fontSize.sm },
  empty: {
    marginTop: spacing[8],
    paddingHorizontal: spacing[6],
    textAlign: "center",
    color: colors.text.muted,
  },
  loading: { marginTop: spacing[8] },
  sectionTitle: {
    marginTop: spacing[6],
    marginBottom: spacing[2],
    paddingHorizontal: spacing[4],
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 1,
  },
  item: { paddingHorizontal: spacing[4], marginBottom: spacing[2] },
  segments: {
    flexDirection: "row",
    gap: spacing[2],
    marginHorizontal: spacing[4],
    marginTop: spacing[4],
  },
  segment: {
    flex: 1,
    padding: spacing[3],
    alignItems: "center",
    borderRadius: radius.md,
    backgroundColor: colors.surface.card,
  },
  segmentSelected: { backgroundColor: "rgba(0, 229, 255, 0.12)" },
  segmentText: { color: colors.text.muted, fontWeight: "700" },
  segmentTextSelected: { color: colors.accent.cyan },
});
