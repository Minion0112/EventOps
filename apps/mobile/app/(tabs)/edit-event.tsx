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

import { useOrganisation } from "../../context/OrganisationContext";
import { Event, EventStatus, getEventById, updateEvent } from "../../lib/event";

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
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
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
      setStartDate(toLocalInput(result.startDate));
      setEndDate(toLocalInput(result.endDate));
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

  function toLocalInput(value: string | null): string {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  function parseDate(value: string): Date | null {
    if (!value.trim()) return null;

    const match = value
      .trim()
      .match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);

    if (!match) return null;

    const [, year, month, day, hours, minutes] = match;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hours),
      Number(minutes),
    );

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day) ||
      date.getHours() !== Number(hours) ||
      date.getMinutes() !== Number(minutes)
    ) {
      return null;
    }

    return date;
  }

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

    const parsedStart = parseDate(startDate);
    const parsedEnd = parseDate(endDate);

    if (startDate.trim() && !parsedStart) {
      Alert.alert("Invalid start date", "Use the format YYYY-MM-DDTHH:mm.");
      return;
    }

    if (endDate.trim() && !parsedEnd) {
      Alert.alert("Invalid end date", "Use the format YYYY-MM-DDTHH:mm.");
      return;
    }

    if (parsedStart && parsedEnd && parsedEnd < parsedStart) {
      Alert.alert(
        "Invalid date range",
        "The event end date cannot be before its start date.",
      );
      return;
    }

    try {
      setSaving(true);

      await updateEvent(event.id, activeOrganisation.id, {
        name,
        description,
        venue,
        startDate: parsedStart?.toISOString() ?? null,
        endDate: parsedEnd?.toISOString() ?? null,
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

        <Text style={styles.label}>Start date and time</Text>
        <TextInput
          style={styles.input}
          value={startDate}
          onChangeText={setStartDate}
          placeholder="YYYY-MM-DDTHH:mm"
          placeholderTextColor="#64748B"
          autoCapitalize="none"
        />

        <Text style={styles.helper}>Example: 2027-02-15T09:00</Text>

        <Text style={styles.label}>End date and time</Text>
        <TextInput
          style={styles.input}
          value={endDate}
          onChangeText={setEndDate}
          placeholder="YYYY-MM-DDTHH:mm"
          placeholderTextColor="#64748B"
          autoCapitalize="none"
        />

        <Text style={styles.helper}>Example: 2027-02-17T18:00</Text>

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
  helper: {
    color: "#64748B",
    fontSize: 11,
    marginTop: 6,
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
