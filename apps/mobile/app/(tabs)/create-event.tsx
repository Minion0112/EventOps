import { useState } from "react";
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
import { useRouter } from "expo-router";

import { useOrganisation } from "../../context/OrganisationContext";
import { createEvent, EventStatus } from "../../lib/event";

export default function CreateEventScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [venue, setVenue] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<"draft" | "upcoming">("draft");
  const [saving, setSaving] = useState(false);

  const handleCreateEvent = async () => {
    if (!activeOrganisation) {
      Alert.alert("Error", "No organisation is selected.");
      return;
    }

    if (!name.trim()) {
      Alert.alert("Missing information", "Please enter an event name.");
      return;
    }

    const parsedStartDate = startDate.trim()
      ? new Date(startDate.trim())
      : null;

    const parsedEndDate = endDate.trim() ? new Date(endDate.trim()) : null;

    if (parsedStartDate && Number.isNaN(parsedStartDate.getTime())) {
      Alert.alert(
        "Invalid start date",
        "Enter a valid date and time in YYYY-MM-DDTHH:mm format.",
      );
      return;
    }

    if (parsedEndDate && Number.isNaN(parsedEndDate.getTime())) {
      Alert.alert(
        "Invalid end date",
        "Enter a valid date and time in YYYY-MM-DDTHH:mm format.",
      );
      return;
    }

    if (parsedStartDate && parsedEndDate && parsedEndDate < parsedStartDate) {
      Alert.alert(
        "Invalid date range",
        "The event end date cannot be before its start date.",
      );
      return;
    }

    try {
      setSaving(true);

      await createEvent({
        organisationId: activeOrganisation.id,
        name,
        description,
        venue,
        startDate: parsedStartDate?.toISOString() ?? null,
        endDate: parsedEndDate?.toISOString() ?? null,
        status: status as EventStatus,
      });

      Alert.alert("Success", "Event created successfully.", [
        {
          text: "Continue",
          onPress: () => router.replace("/event"),
        },
      ]);
    } catch (error) {
      Alert.alert(
        "Could not create event",
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (!activeOrganisation) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>
          Please select an organisation first.
        </Text>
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
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>← Back to Events</Text>
          </Pressable>

          <Text style={styles.eyebrow}>EVENT MANAGEMENT</Text>
          <Text style={styles.title}>Create Event</Text>
          <Text style={styles.subtitle}>
            Set up a new event for {activeOrganisation.name}.
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.sectionTitle}>BASIC INFORMATION</Text>

          <Text style={styles.label}>Event name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Annual Tech Fest 2027"
            placeholderTextColor="#64748B"
            value={name}
            onChangeText={setName}
            maxLength={100}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="What is this event about?"
            placeholderTextColor="#64748B"
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            maxLength={1000}
          />

          <Text style={styles.label}>Venue</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter event location"
            placeholderTextColor="#64748B"
            value={venue}
            onChangeText={setVenue}
            maxLength={200}
          />

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>EVENT SCHEDULE</Text>

          <Text style={styles.label}>Start date and time</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DDTHH:mm"
            placeholderTextColor="#64748B"
            value={startDate}
            onChangeText={setStartDate}
            autoCapitalize="none"
          />

          <Text style={styles.helperText}>Example: 2027-02-15T09:00</Text>

          <Text style={styles.label}>End date and time</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DDTHH:mm"
            placeholderTextColor="#64748B"
            value={endDate}
            onChangeText={setEndDate}
            autoCapitalize="none"
          />

          <Text style={styles.helperText}>Example: 2027-02-17T18:00</Text>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>INITIAL STATUS</Text>

          <View style={styles.statusOptions}>
            <Pressable
              style={[
                styles.statusOption,
                status === "draft" && styles.selectedStatus,
              ]}
              onPress={() => setStatus("draft")}>
              <Text
                style={[
                  styles.statusOptionText,
                  status === "draft" && styles.selectedStatusText,
                ]}>
                Draft
              </Text>
              <Text style={styles.statusDescription}>
                Save without publishing
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.statusOption,
                status === "upcoming" && styles.selectedStatus,
              ]}
              onPress={() => setStatus("upcoming")}>
              <Text
                style={[
                  styles.statusOptionText,
                  status === "upcoming" && styles.selectedStatusText,
                ]}>
                Upcoming
              </Text>
              <Text style={styles.statusDescription}>Mark as upcoming</Text>
            </Pressable>
          </View>

          <Pressable
            style={[styles.submitButton, saving && styles.disabledButton]}
            onPress={handleCreateEvent}
            disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#0B1120" />
            ) : (
              <Text style={styles.submitButtonText}>Create Event</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0B1120",
  },
  content: {
    paddingBottom: 40,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    marginBottom: 28,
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
    marginTop: 8,
    lineHeight: 20,
  },
  form: {
    paddingHorizontal: 20,
  },
  sectionTitle: {
    color: "#38BDF8",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 18,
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
  helperText: {
    color: "#64748B",
    fontSize: 11,
    marginTop: 6,
  },
  divider: {
    height: 1,
    backgroundColor: "#263449",
    marginVertical: 28,
  },
  statusOptions: {
    flexDirection: "row",
    gap: 12,
  },
  statusOption: {
    flex: 1,
    backgroundColor: "#151F30",
    borderWidth: 1,
    borderColor: "#263449",
    borderRadius: 10,
    padding: 14,
  },
  selectedStatus: {
    borderColor: "#38BDF8",
    backgroundColor: "#172B40",
  },
  statusOptionText: {
    color: "#CBD5E1",
    fontSize: 14,
    fontWeight: "700",
  },
  selectedStatusText: {
    color: "#38BDF8",
  },
  statusDescription: {
    color: "#64748B",
    fontSize: 11,
    marginTop: 6,
  },
  submitButton: {
    backgroundColor: "#38BDF8",
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 32,
  },
  submitButtonText: {
    color: "#0B1120",
    fontSize: 15,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.6,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: "#0B1120",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    color: "#FB7185",
    textAlign: "center",
  },
});
