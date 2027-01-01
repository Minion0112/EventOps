import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { spacing } from "@event-ops/config";

import {
  askForHelp,
  EMERGENCY_TYPE_LABELS,
  type EmergencyType,
} from "../lib/emergency";
import { showError } from "../lib/errors";
import { ChipPicker, Field } from "./Form";
import { HoldButton } from "./HoldButton";

const TYPE_OPTIONS = (
  Object.keys(EMERGENCY_TYPE_LABELS) as EmergencyType[]
).map((value) => ({ value, label: EMERGENCY_TYPE_LABELS[value] }));

/** Type, location and a hold to send. `onSent` gets the new emergency's ID. */
export function EmergencyForm({
  organisationId,
  onSent,
}: {
  organisationId: string;
  onSent: (emergencyId: string) => void;
}) {
  const [type, setType] = useState<EmergencyType | null>(null);
  const [location, setLocation] = useState("");
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!type || sending) return;

    try {
      setSending(true);
      const emergencyId = await askForHelp(organisationId, type, location);
      setType(null);
      setLocation("");
      onSent(emergencyId);
    } catch (err) {
      showError("HELP REQUEST NOT SENT", err);
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.form}>
      <ChipPicker<EmergencyType | null>
        label="WHAT KIND OF EMERGENCY? *"
        options={TYPE_OPTIONS}
        value={type}
        onChange={setType}
      />
      <Field
        label="WHERE ARE YOU? *"
        value={location}
        onChangeText={setLocation}
        placeholder="e.g. Gate 3, next to the ticket desk"
        maxLength={200}
        editable={!sending}
      />
      <HoldButton
        label="HOLD 2 SECONDS TO ALERT EVERYONE"
        blockedLabel={
          !type
            ? "Choose the kind of emergency"
            : !location.trim()
              ? "Enter your location"
              : null
        }
        busy={sending}
        onHold={handleSend}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: spacing[4] },
});
