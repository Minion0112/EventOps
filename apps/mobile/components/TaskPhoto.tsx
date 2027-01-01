import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";
import { colors, radius, spacing } from "@event-ops/config";

import { getPhotoUrl } from "../lib/photo";

/** A task's completion photo. Tap to see it full screen. */
export function TaskPhoto({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    setFailed(false);

    getPhotoUrl(path)
      .then((result) => {
        if (!cancelled) setUrl(result);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [path, attempt]);

  if (failed) {
    return (
      <TouchableOpacity
        style={styles.frame}
        onPress={() => setAttempt(attempt + 1)}>
        <Text style={styles.retry}>Photo didn't load. Tap to try again.</Text>
      </TouchableOpacity>
    );
  }

  if (!url) {
    return <ActivityIndicator style={styles.frame} color={colors.accent.cyan} />;
  }

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        accessibilityLabel="Open photo full screen">
        <Image
          style={styles.frame}
          source={{ uri: url }}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      </TouchableOpacity>

      <Modal
        visible={open}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}>
        <Pressable
          style={styles.viewer}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close photo">
          <Image
            style={styles.fullPhoto}
            source={{ uri: url }}
            resizeMode="contain"
          />
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    height: 220,
    marginTop: spacing[3],
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.surface.card,
  },
  retry: { textAlign: "center", color: colors.text.secondary },
  viewer: { flex: 1, backgroundColor: "#000" },
  fullPhoto: { flex: 1 },
});
