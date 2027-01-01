import React, { useCallback } from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { EmergencyForm } from "../../components/EmergencyForm";
import { ListScreen } from "../../components/ListScreen";
import { useOrganisation } from "../../context/OrganisationContext";
import {
  EMERGENCY_TYPE_LABELS,
  getEmergencies,
  needsHelp,
  type Emergency,
} from "../../lib/emergency";
import { formatDateTime } from "../../lib/eventDate";
import { getMemberName, getMembers } from "../../lib/member";
import { useLiveData } from "../../lib/useLiveData";

export default function EmergencyScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();
  const organisationId = activeOrganisation?.id;

  const load = useCallback(async () => {
    if (!organisationId) return null;

    const [emergencies, members] = await Promise.all([
      getEmergencies(organisationId),
      getMembers(organisationId),
    ]);

    return {
      emergencies,
      names: new Map(
        members.map((member) => [member.userId, getMemberName(member)]),
      ),
    };
  }, [organisationId]);

  const { data, error, refreshing, refresh } = useLiveData(
    "emergencies",
    organisationId,
    load,
  );

  const open = (emergencyId: string) =>
    router.push({ pathname: "/emergency-details", params: { emergencyId } });

  const nameOf = (userId: string | null) =>
    (userId && data?.names.get(userId)) || "Former member";

  const pick = (matches: (emergency: Emergency) => boolean) =>
    data?.emergencies.filter(matches) ?? [];

  return (
    <ListScreen
      title="Emergency"
      subtitle="Alerts everyone in your organisation"
      sections={
        data
          ? [
              {
                title: "NEEDS HELP",
                data: pick((item) => needsHelp(item) && !item.isIgnored),
              },
              {
                title: "SOMEONE IS RESPONDING",
                data: pick((item) => !item.resolvedAt && !needsHelp(item)),
              },
              {
                title: "IGNORED BY YOU, STILL NEEDS HELP",
                data: pick((item) => needsHelp(item) && item.isIgnored),
              },
              {
                title: "RESOLVED",
                data: pick((item) => item.resolvedAt !== null),
              },
            ]
          : undefined
      }
      emptyText="No emergencies."
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
      controls={
        organisationId && (
          <EmergencyForm organisationId={organisationId} onSent={open} />
        )
      }
      renderItem={(item) => (
        <TouchableOpacity
          style={[
            styles.card,
            needsHelp(item) && styles.urgent,
            item.resolvedAt !== null && styles.resolved,
          ]}
          onPress={() => open(item.id)}>
          <Text style={styles.type}>
            {EMERGENCY_TYPE_LABELS[item.type].toUpperCase()}
          </Text>
          <Text style={styles.location}>{item.location}</Text>
          <Text style={styles.detail}>
            {item.isMine ? "You" : nameOf(item.createdById)} ·{" "}
            {formatDateTime(item.createdAt)}
          </Text>
          {item.responderId && !item.resolvedAt && (
            <Text style={styles.responder}>
              {nameOf(item.responderId)} is responding
            </Text>
          )}
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing[4],
    gap: spacing[1],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  urgent: { borderColor: colors.accent.rose },
  resolved: { opacity: 0.6 },
  type: { color: colors.accent.rose, fontSize: 10, fontWeight: "800" },
  location: { color: colors.text.primary, fontWeight: "700" },
  detail: { color: colors.text.secondary, fontSize: typography.fontSize.xs },
  responder: {
    color: colors.accent.emerald,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
  },
});
