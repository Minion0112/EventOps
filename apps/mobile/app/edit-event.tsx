import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import { DateTimeField } from "../components/DateTimeField";
import { useOrganisation } from "../context/OrganisationContext";
import { showError } from "../lib/errors";
import { Event, EventStatus, getEventById, updateEvent } from "../lib/event";
import { NO_DATE_TIME, readEventDates, toParts } from "../lib/eventDate";

const STATUSES: EventStatus[] = [
  "draft",
  "upcoming",
  "live",
  "completed",
  "cancelled",
];

export default function EditEventScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { activeOrganisation } = useOrganisation();

  const canEdit =
    activeOrganisation?.role === "owner" ||
    activeOrganisation?.role === "admin";

  const [event, setEvent] = useState<Event | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [venue, setVenue] = useState("");
  const [start, setStart] = useState(NO_DATE_TIME);
  const [end, setEnd] = useState(NO_DATE_TIME);
  const [status, setStatus] = useState<EventStatus>("draft");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setName(result.name);
      setDescription(result.description ?? "");
      setVenue(result.venue ?? "");
      setStart(toParts(result.startDate));
      setEnd(toParts(result.endDate));
      setStatus(result.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load event.");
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

  const handleSave = async () => {
    if (!event || !activeOrganisation) return;

    if (!canEdit) {
      Alert.alert(
        "Permission denied",
        "Only organisation owners and admins can edit events.",
      );
      return;
    }

    if (!name.trim()) {
      Alert.alert("Missing information", "Event name is required.");
      return;
    }

    let dates: ReturnType<typeof readEventDates>;
    try {
      dates = readEventDates(start, end);
    } catch (err) {
      showError("Check the schedule", err);
      return;
    }

    try {
      setSaving(true);

      await updateEvent(event.id, activeOrganisation.id, {
        name,
        description,
        venue,
        ...dates,
        status,
      });

      Alert.alert("Success", "Event updated successfully.", [
        {
          text: "Continue",
          onPress: () => router.back(),
        },
      ]);
    } catch (err) {
      Alert.alert(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update the event.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#38BDF8" size="large" />
      </View>
    );
  }

  if (error || !event) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error || "Event not found."}</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  if (!canEdit) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          You don't have permission to edit this event.
        </Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>← Back to Details</Text>
        </Pressable>

        <Text style={styles.eyebrow}>EVENT MANAGEMENT</Text>
        <Text style={styles.title}>Edit Event</Text>
        <Text style={styles.subtitle}>
          Update the information and operational status of this event.
        </Text>

        <Text style={styles.sectionTitle}>BASIC INFORMATION</Text>

        <Text style={styles.label}>Event name *</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Event name"
          placeholderTextColor="#64748B"
          maxLength={100}
        />

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="Event description"
          placeholderTextColor="#64748B"
          multiline
          textAlignVertical="top"
          maxLength={1000}
        />

        <Text style={styles.label}>Venue</Text>
        <TextInput
          style={styles.input}
          value={venue}
          onChangeText={setVenue}
          placeholder="Event venue"
          placeholderTextColor="#64748B"
          maxLength={200}
        />

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>EVENT SCHEDULE</Text>

        <DateTimeField name="Start" value={start} onChange={setStart} />
        <DateTimeField
          name="End"
          value={end}
          onChange={setEnd}
          minDay={start.day}
        />

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>EVENT STATUS</Text>

        {STATUSES.map((item) => (
          <Pressable
            key={item}
            style={[
              styles.statusOption,
              status === item && styles.selectedStatus,
            ]}
            onPress={() => setStatus(item)}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: getStatusColor(item) },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                status === item && styles.selectedStatusText,
              ]}>
              {item.toUpperCase()}
            </Text>
            {status === item && (
              <Text style={styles.selectedLabel}>SELECTED</Text>
            )}
          </Pressable>
        ))}

        <Pressable
          style={[styles.saveButton, saving && styles.disabledButton]}
          onPress={handleSave}
          disabled={saving}>
          {saving ? (
            <ActivityIndicator color="#0B1120" />
          ) : (
            <Text style={styles.saveButtonText}>Save Changes</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function getStatusColor(status: EventStatus): string {
  const colors: Record<EventStatus, string> = {
    draft: "#94A3B8",
    upcoming: "#38BDF8",
    live: "#34D399",
    completed: "#A78BFA",
    cancelled: "#FB7185",
  };

  return colors[status];
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0B1120",
  },
  content: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 50,
  },
  center: {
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
    marginBottom: 28,
  },
  eyebrow: {
    color: "#38BDF8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 8,
  },
  title: {
    color: "#F8FAFC",
    fontSize: 30,
    fontWeight: "800",
  },
  subtitle: {
    color: "#94A3B8",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 28,
  },
  sectionTitle: {
    color: "#38BDF8",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 12,
    marginBottom: 16,
  },
  label: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: "#151F30",
    borderWidth: 1,
    borderColor: "#263449",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: "#F8FAFC",
    fontSize: 14,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 13,
  },
  divider: {
    height: 1,
    backgroundColor: "#263449",
    marginVertical: 26,
  },
  statusOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#151F30",
    borderWidth: 1,
    borderColor: "#263449",
    borderRadius: 9,
    padding: 14,
    marginBottom: 9,
  },
  selectedStatus: {
    borderColor: "#38BDF8",
    backgroundColor: "#172B40",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  statusText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
  },
  selectedStatusText: {
    color: "#38BDF8",
  },
  selectedLabel: {
    color: "#38BDF8",
    fontSize: 9,
    fontWeight: "800",
    marginLeft: "auto",
  },
  saveButton: {
    backgroundColor: "#38BDF8",
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 28,
  },
  saveButtonText: {
    color: "#0B1120",
    fontSize: 15,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.6,
  },
  errorText: {
    color: "#FB7185",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 16,
  },
});
