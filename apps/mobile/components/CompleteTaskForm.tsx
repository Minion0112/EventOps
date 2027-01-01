import React, { useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { showError } from "../lib/errors";
import { pickPhoto, type PickedPhoto } from "../lib/photo";
import { SubmitButton } from "./Form";

interface CompleteTaskFormProps {
  saving: boolean;
  onComplete: (photo: PickedPhoto | null) => void;
  onCancel: () => void;
}

/** Optional photo, then a button to confirm the task is done. */
export function CompleteTaskForm({
  saving,
  onComplete,
  onCancel,
}: CompleteTaskFormProps) {
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);

  const handlePick = async (source: "camera" | "library") => {
    try {
      const picked = await pickPhoto(source);
      if (picked) setPhoto(picked);
    } catch (err) {
      showError("Photo not added", err);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.label}>ADD A PHOTO (OPTIONAL)</Text>

      {photo ? (
        <>
          <Image style={styles.photo} source={{ uri: photo.uri }} />
          <TouchableOpacity
            style={styles.textButton}
            disabled={saving}
            onPress={() => setPhoto(null)}>
            <Text style={styles.remove}>Remove photo</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={styles.sources}>
          <TouchableOpacity
            style={styles.source}
            disabled={saving}
            onPress={() => handlePick("camera")}>
            <Ionicons name="camera" size={22} color={colors.accent.cyan} />
            <Text style={styles.sourceText}>Take photo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.source}
            disabled={saving}
            onPress={() => handlePick("library")}>
            <Ionicons name="image" size={22} color={colors.accent.cyan} />
            <Text style={styles.sourceText}>Choose photo</Text>
          </TouchableOpacity>
        </View>
      )}

      <SubmitButton
        label={photo ? "Complete with photo" : "Complete without photo"}
        saving={saving}
        onPress={() => onComplete(photo)}
      />
      <TouchableOpacity
        style={styles.textButton}
        disabled={saving}
        onPress={onCancel}>
        <Text style={styles.cancel}>Not yet</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing[6],
    padding: spacing[4],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
    backgroundColor: colors.surface.card,
  },
  label: {
    marginBottom: spacing[3],
    color: colors.text.secondary,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
  },
  photo: { width: "100%", height: 220, borderRadius: radius.md },
  sources: { flexDirection: "row", gap: spacing[3] },
  source: {
    flex: 1,
    alignItems: "center",
    gap: spacing[2],
    padding: spacing[4],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  sourceText: { color: colors.text.primary, fontWeight: "600" },
  textButton: { marginTop: spacing[2], padding: spacing[2], alignItems: "center" },
  remove: { color: colors.accent.rose, fontWeight: "700" },
  cancel: { color: colors.text.secondary, fontWeight: "700" },
});
