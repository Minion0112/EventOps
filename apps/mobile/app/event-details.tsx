import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";

import { useOrganisation } from "../context/OrganisationContext";
import { Event, EventStatus, getEventById, deleteEvent } from "../lib/event";

const STATUS_COLORS: Record<EventStatus, string> = {
  draft: "#94A3B8",
  upcoming: "#38BDF8",
  live: "#34D399",
  completed: "#A78BFA",
  cancelled: "#FB7185",
};

const STATUS_LABELS: Record<EventStatus, string> = {
  draft: "DRAFT",
  upcoming: "UPCOMING",
  live: "LIVE",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
};

function formatDate(date: string | null): string {
  if (!date) return "Not specified";

  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function EventDetailsScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { activeOrganisation } = useOrganisation();

  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = activeOrganisation?.role === "owner";

  const loadEvent = useCallback(async () => {
    if (!eventId || !activeOrganisation) {
      setError("Event or organisation not found.");
      setLoading(false);
      return;
    }

    try {
      setError(null);

      const result = await getEventById(eventId, activeOrganisation.id);

      setEvent(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load event details.",
      );
    } finally {
      setLoading(false);
    }
  }, [eventId, activeOrganisation]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadEvent();
    }, [loadEvent]),
  );

  const handleDelete = () => {
    if (!event || !activeOrganisation) return;

    Alert.alert(
      "Delete Event",
      `Are you sure you want to delete "${event.name}"? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setDeleting(true);

              await deleteEvent(event.id, activeOrganisation.id);

              Alert.alert("Success", "Event deleted successfully.", [
                {
                  text: "Continue",
                  onPress: () => router.back(),
                },
              ]);
            } catch (err) {
              Alert.alert(
                "Deletion failed",
                err instanceof Error
                  ? err.message
                  : "Unable to delete this event.",
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#38BDF8" />
      </View>
    );
  }

  if (error || !event) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error || "Event not found."}</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backLink}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <Text style={styles.eyebrow}>EVENT DETAILS</Text>
      <Text style={styles.title}>{event.name}</Text>

      <View
        style={[
          styles.statusBadge,
          { borderColor: STATUS_COLORS[event.status] },
        ]}>
        <View
          style={[
            styles.statusDot,
            { backgroundColor: STATUS_COLORS[event.status] },
          ]}
        />
        <Text
          style={[styles.statusText, { color: STATUS_COLORS[event.status] }]}>
          {STATUS_LABELS[event.status]}
        </Text>
      </View>
      {(activeOrganisation?.role === "owner" ||
        activeOrganisation?.role === "admin") && (
        <Pressable
          style={styles.editButton}
          onPress={() =>
            router.push({
              pathname: "/edit-event",
              params: { eventId: event.id },
            })
          }>
          <Text style={styles.editButtonText}>Edit Event</Text>
        </Pressable>
      )}
      <Pressable
        style={styles.editButton}
        onPress={() =>
          router.push({
            pathname: "/event-team",
            params: { eventId: event.id, name: event.name },
          })
        }>
        <Text style={styles.editButtonText}>Event Team</Text>
      </Pressable>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>OVERVIEW</Text>

        <Text style={styles.label}>Description</Text>
        <Text style={styles.value}>
          {event.description || "No description provided."}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.label}>Venue</Text>
        <Text style={styles.value}>{event.venue || "Venue not specified"}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>EVENT SCHEDULE</Text>

        <Text style={styles.label}>Start</Text>
        <Text style={styles.value}>{formatDate(event.startDate)}</Text>

        <View style={styles.divider} />

        <Text style={styles.label}>End</Text>
        <Text style={styles.value}>{formatDate(event.endDate)}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>RECORD INFORMATION</Text>

        <Text style={styles.label}>Created</Text>
        <Text style={styles.value}>{formatDate(event.createdAt)}</Text>

        <View style={styles.divider} />

        <Text style={styles.label}>Last updated</Text>
        <Text style={styles.value}>{formatDate(event.updatedAt)}</Text>
      </View>

      {isOwner && (
        <Pressable
          style={[styles.deleteButton, deleting && styles.disabledButton]}
          onPress={handleDelete}
          disabled={deleting}>
          {deleting ? (
            <ActivityIndicator color="#FB7185" />
          ) : (
            <Text style={styles.deleteButtonText}>Delete Event</Text>
          )}
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  editButton: {
    alignSelf: "flex-start",
    backgroundColor: "#172B40",
    borderWidth: 1,
    borderColor: "#38BDF8",
    borderRadius: 9,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginBottom: 20,
  },

  editButtonText: {
    color: "#38BDF8",
    fontSize: 13,
    fontWeight: "700",
  },
  container: {
    flex: 1,
    backgroundColor: "#0B1120",
  },
  content: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 50,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: "#0B1120",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  backText: {
    color: "#38BDF8",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 30,
  },
  eyebrow: {
    color: "#38BDF8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    color: "#F8FAFC",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 16,
  },
  statusBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 7,
    marginBottom: 28,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "800",
  },
  section: {
    backgroundColor: "#151F30",
    borderWidth: 1,
    borderColor: "#263449",
    borderRadius: 13,
    padding: 18,
    marginBottom: 16,
  },
  sectionTitle: {
    color: "#38BDF8",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 20,
  },
  label: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 7,
  },
  value: {
    color: "#E2E8F0",
    fontSize: 14,
    lineHeight: 21,
  },
  divider: {
    height: 1,
    backgroundColor: "#263449",
    marginVertical: 16,
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: "#FB7185",
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 12,
  },
  deleteButtonText: {
    color: "#FB7185",
    fontSize: 14,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.5,
  },
  errorText: {
    color: "#FB7185",
    textAlign: "center",
    marginBottom: 16,
  },
  backLink: {
    color: "#38BDF8",
    fontWeight: "700",
  },
});
