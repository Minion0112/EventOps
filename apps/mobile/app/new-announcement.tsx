import React, { useState } from "react";
import { ActivityIndicator, Alert, Text } from "react-native";
import { useRouter } from "expo-router";
import { colors } from "@event-ops/config";

import { ChipPicker, Field, Page, SubmitButton } from "../components/Form";
import { useOrganisation } from "../context/OrganisationContext";
import { postAnnouncement } from "../lib/announcement";
import { showError } from "../lib/errors";
import type { Priority } from "../lib/task";
import { useScopeOptions } from "../lib/useScopeOptions";

const EVERYONE = "everyone";

export default function NewAnnouncementScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();
  const { options, error } = useScopeOptions();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  // Not preselected, so nobody messages the whole organisation by accident.
  const [audience, setAudience] = useState("");
  const [saving, setSaving] = useState(false);

  const handlePost = async () => {
    if (!activeOrganisation || !options) return;

    if (!audience) {
      Alert.alert("Choose who it's for", "Pick who should get this.");
      return;
    }

    const isIn = (list: { value: string }[]) =>
      list.some((option) => option.value === audience);

    try {
      setSaving(true);
      await postAnnouncement(activeOrganisation.id, {
        title,
        body,
        priority,
        departmentId: isIn(options.departments) ? audience : null,
        eventId: isIn(options.events) ? audience : null,
      });
      router.back();
    } catch (err) {
      showError("Not posted", err);
    } finally {
      setSaving(false);
    }
  };

  if (!options) {
    return (
      <Page eyebrow="ANNOUNCEMENTS" title="New announcement">
        {error ? (
          <Text style={{ color: colors.accent.rose }}>{error}</Text>
        ) : (
          <ActivityIndicator color={colors.accent.cyan} />
        )}
      </Page>
    );
  }

  return (
    <Page eyebrow="ANNOUNCEMENTS" title="New announcement">
      <ChipPicker
        label="WHO IS IT FOR? *"
        value={audience}
        onChange={setAudience}
        options={[
          ...(options.scope.isAdmin
            ? [{ value: EVERYONE, label: "Everyone" }]
            : []),
          ...options.departments,
          ...options.events.map((event) => ({
            value: event.value,
            label: `${event.label} team`,
          })),
        ]}
      />
      <Field
        label="TITLE *"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Gates open 30 minutes early"
        maxLength={120}
      />
      <Field
        label="MESSAGE"
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={2000}
      />
      <ChipPicker<Priority>
        label="PRIORITY"
        value={priority}
        onChange={setPriority}
        options={[
          { value: "normal", label: "Normal" },
          { value: "urgent", label: "Urgent" },
        ]}
      />
      <SubmitButton label="Post" saving={saving} onPress={handlePost} />
    </Page>
  );
}
