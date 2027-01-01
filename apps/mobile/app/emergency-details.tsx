import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { Page } from "../components/Form";
import { PersonPicker } from "../components/PersonPicker";
import { useOrganisation } from "../context/OrganisationContext";
import {
  acceptEmergency,
  assignEmergency,
  EMERGENCY_TYPE_LABELS,
  getEmergency,
  ignoreEmergency,
  needsHelp,
  resolveEmergency,
} from "../lib/emergency";
import { showError } from "../lib/errors";
import { formatDateTime } from "../lib/eventDate";
import { getMemberName, getMembers } from "../lib/member";
import { canManageSomething, getMyScope } from "../lib/scope";
import { getMyId } from "../lib/supabase";
import { useLiveData } from "../lib/useLiveData";

export default function EmergencyDetailsScreen() {
  const router = useRouter();
  const { emergencyId } = useLocalSearchParams<{ emergencyId: string }>();
  const { activeOrganisation } = useOrganisation();
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!activeOrganisation) return null;

    const [emergency, members, scope, myId] = await Promise.all([
      getEmergency(emergencyId),
      getMembers(activeOrganisation.id),
      getMyScope(activeOrganisation),
      getMyId(),
    ]);

    return { emergency, members, isLead: canManageSomething(scope), myId };
  }, [activeOrganisation, emergencyId]);

  const { data, error, reload } = useLiveData(
    "emergencies",
    activeOrganisation?.id,
    load,
  );

  /** Returns whether it worked. Either way, the screen shows the latest. */
  const run = async (failure: string, action: () => Promise<void>) => {
    let succeeded = false;
    setSaving(true);
    try {
      await action();
      succeeded = true;
    } catch (err) {
      showError(failure, err);
    }
    await reload();
    setSaving(false);
    return succeeded;
  };

  const handleIgnore = async () => {
    const ignored = await run("Not ignored", () => ignoreEmergency(emergencyId));
    if (ignored) router.back();
  };

  if (!data) {
    return (
      <Page eyebrow="EMERGENCY" title={error ? "Unable to open" : ""}>
        {error ? (
          <>
            <Text style={styles.error}>{error}</Text>
            <TouchableOpacity onPress={reload}>
              <Text style={styles.link}>Try again</Text>
            </TouchableOpacity>
          </>
        ) : (
          <ActivityIndicator color={colors.accent.rose} />
        )}
      </Page>
    );
  }

  const { emergency, members, isLead, myId } = data;
  const nameOf = (userId: string | null) => {
    if (userId === myId) return "You";
    const member = members.find((person) => person.userId === userId);
    return member ? getMemberName(member) : "Former member";
  };

  const isOpen = needsHelp(emergency);
  const isResponding = emergency.responderId === myId;
  const canResolve =
    !emergency.resolvedAt && (emergency.isMine || isResponding || isLead);

  return (
    <Page
      eyebrow={`${EMERGENCY_TYPE_LABELS[emergency.type].toUpperCase()} EMERGENCY`}
      title={emergency.location}>
      {error && <Text style={styles.error}>{error}</Text>}
      <Text style={styles.detail}>
        {emergency.isMine
          ? "You asked for help"
          : `${nameOf(emergency.createdById)} needs help`}
        {` · ${formatDateTime(emergency.createdAt)}`}
      </Text>

      <View
        style={[styles.status, isOpen ? styles.statusOpen : styles.statusHandled]}>
        {emergency.resolvedAt ? (
          <>
            <Text style={styles.statusTitle}>Resolved</Text>
            <Text style={styles.detail}>
              {nameOf(emergency.resolvedById)} ·{" "}
              {formatDateTime(emergency.resolvedAt)}
            </Text>
          </>
        ) : isOpen ? (
          <>
            <Text style={styles.statusTitle}>Nobody is responding yet</Text>
            {emergency.isMine && (
              <Text style={styles.detail}>
                Everyone has been alerted. You'll see here who is coming.
              </Text>
            )}
          </>
        ) : (
          <>
            <Text style={styles.statusTitle}>
              {isResponding
                ? "You are responding"
                : `${nameOf(emergency.responderId)} is responding`}
            </Text>
            {emergency.acceptedAt && (
              <Text style={styles.detail}>
                Since {formatDateTime(emergency.acceptedAt)}
              </Text>
            )}
          </>
        )}
      </View>

      {isOpen && !emergency.isMine && (
        <View style={styles.choices}>
          <TouchableOpacity
            style={[styles.choice, styles.accept]}
            disabled={saving}
            onPress={() =>
              run("Not accepted", () => acceptEmergency(emergencyId))
            }>
            {saving ? (
              <ActivityIndicator color={colors.text.inverse} />
            ) : (
              <Text style={styles.acceptText}>Accept</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.choice, styles.ignore]}
            disabled={saving}
            onPress={handleIgnore}>
            <Text style={styles.ignoreText}>Ignore</Text>
          </TouchableOpacity>
        </View>
      )}

      {isLead && !emergency.resolvedAt && (
        <PersonPicker
          label={isOpen ? "ASSIGN IT AS A TASK" : "HAND IT TO SOMEONE ELSE"}
          placeholder="Choose a person"
          selected={null}
          people={members.filter(
            (member) =>
              member.userId !== emergency.createdById &&
              member.userId !== emergency.responderId,
          )}
          listName="Everyone"
          disabled={saving}
          onChange={(userId) => {
            if (!userId) return;
            void run("Not assigned", () =>
              assignEmergency(emergencyId, userId, emergency.responderId),
            );
          }}
        />
      )}

      {canResolve && (
        <TouchableOpacity
          style={styles.resolve}
          disabled={saving}
          onPress={() =>
            run("Not resolved", () => resolveEmergency(emergencyId))
          }>
          <Text style={styles.link}>Mark as resolved</Text>
        </TouchableOpacity>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.accent.rose, fontWeight: "700" },
  link: { color: colors.accent.cyan, fontWeight: "700" },
  detail: {
    marginTop: spacing[1],
    color: colors.text.secondary,
    fontSize: typography.fontSize.sm,
  },
  status: {
    marginTop: spacing[6],
    padding: spacing[4],
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: colors.surface.card,
  },
  statusOpen: { borderColor: colors.accent.rose },
  statusHandled: { borderColor: colors.accent.emerald },
  statusTitle: {
    color: colors.text.primary,
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
  },
  choices: { flexDirection: "row", gap: spacing[3], marginTop: spacing[6] },
  choice: {
    flex: 1,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  accept: { backgroundColor: colors.accent.emerald },
  acceptText: {
    color: colors.text.inverse,
    fontSize: typography.fontSize.lg,
    fontWeight: "800",
  },
  ignore: { borderWidth: 1, borderColor: colors.border.default },
  ignoreText: {
    color: colors.text.secondary,
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
  },
  resolve: {
    marginTop: spacing[6],
    padding: spacing[3],
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
});
