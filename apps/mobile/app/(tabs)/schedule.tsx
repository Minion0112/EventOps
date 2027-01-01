import React, { useCallback, useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { ListScreen } from "../../components/ListScreen";
import { useOrganisation } from "../../context/OrganisationContext";
import {
  EVENT_STATUS_COLORS,
  EVENT_STATUS_LABELS,
  getOrganisationEvents,
  type Event,
} from "../../lib/event";
import { formatDateTime } from "../../lib/eventDate";
import { buildSchedule } from "../../lib/schedule";
import { useLiveData } from "../../lib/useLiveData";

function describeTime(event: Event): string {
  if (!event.startDate) {
    return event.endDate
      ? `Ends ${formatDateTime(event.endDate)}`
      : "Date not set";
  }

  const start = formatDateTime(event.startDate);
  return event.endDate ? `${start} – ${formatDateTime(event.endDate)}` : start;
}

export default function ScheduleScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();
  const organisationId = activeOrganisation?.id;
  const canCreate =
    activeOrganisation?.role === "owner" ||
    activeOrganisation?.role === "admin";

  const load = useCallback(
    async () => (organisationId ? getOrganisationEvents(organisationId) : []),
    [organisationId],
  );
  const { data, error, refreshing, refresh } = useLiveData(
    "events",
    organisationId,
    load,
  );
  const sections = useMemo(() => data && buildSchedule(data, new Date()), [data]);

  return (
    <ListScreen
      title="Schedule"
      subtitle={activeOrganisation?.name}
      sections={sections}
      emptyText="No events yet."
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
      action={
        canCreate
          ? {
              label: "+ Create event",
              onPress: () => router.push("/create-event"),
            }
          : undefined
      }
      renderItem={(event) => {
        const color = EVENT_STATUS_COLORS[event.status];

        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: "/event-details",
                params: { eventId: event.id },
              })
            }>
            <View style={styles.top}>
              <Text style={styles.name}>{event.name}</Text>
              <Text style={[styles.status, { color }]}>
                {EVENT_STATUS_LABELS[event.status]}
              </Text>
            </View>
            <Text style={styles.detail}>{describeTime(event)}</Text>
            {event.venue && <Text style={styles.detail}>{event.venue}</Text>}
          </TouchableOpacity>
        );
      }}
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
  top: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
  name: { flex: 1, color: colors.text.primary, fontWeight: "700" },
  status: { fontSize: 10, fontWeight: "800" },
  detail: { color: colors.text.secondary, fontSize: typography.fontSize.xs },
});
