import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing, typography } from "@event-ops/config";

/** Full-screen page with a back link and heading, for forms and details. */
export function Page({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing[4] },
        ]}
        keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Text style={styles.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Field({
  label,
  ...input
}: TextInputProps & { label: string }) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.text.muted}
        {...input}
        style={[styles.input, input.multiline && styles.multiline]}
      />
    </>
  );
}

/** Pick one option from a row of chips. */
export function ChipPicker<T extends string | null>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((option) => {
          const selected = option.value === value;

          return (
            <TouchableOpacity
              key={option.value ?? "none"}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => onChange(option.value)}
              accessibilityState={{ selected }}>
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
}

export function SubmitButton({
  label,
  saving,
  onPress,
}: {
  label: string;
  saving: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.submit} onPress={onPress} disabled={saving}>
      {saving ? (
        <ActivityIndicator color={colors.text.inverse} />
      ) : (
        <Text style={styles.submitText}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface.bg },
  content: { paddingHorizontal: spacing[4], paddingBottom: spacing[8] },
  back: { alignSelf: "flex-start", marginBottom: spacing[6] },
  link: { color: colors.accent.cyan, fontWeight: "700" },
  eyebrow: {
    color: colors.accent.cyan,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: {
    marginTop: spacing[2],
    color: colors.text.primary,
    fontSize: typography.fontSize["2xl"],
    fontWeight: "700",
  },
  label: {
    marginTop: spacing[6],
    marginBottom: spacing[2],
    color: colors.text.secondary,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
  },
  input: {
    padding: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
    color: colors.text.primary,
  },
  multiline: { minHeight: 100, textAlignVertical: "top" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  chip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.card,
  },
  chipSelected: {
    borderColor: colors.accent.cyan,
    backgroundColor: "rgba(0, 229, 255, 0.12)",
  },
  chipText: { color: colors.text.secondary, fontWeight: "600" },
  chipTextSelected: { color: colors.accent.cyan },
  submit: {
    marginTop: spacing[8],
    padding: spacing[4],
    alignItems: "center",
    borderRadius: radius.md,
    backgroundColor: colors.accent.cyan,
  },
  submitText: { color: colors.text.inverse, fontWeight: "800" },
});
