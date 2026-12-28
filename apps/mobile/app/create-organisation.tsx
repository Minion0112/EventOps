import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors } from "@event-ops/config";
import { resetTo } from "../lib/navigation";
import { createOrganisation } from "../lib/organisation";
import { useOrganisation } from "../context/OrganisationContext";

export default function CreateOrganisationScreen() {
  const router = useRouter();

  const { refreshOrganisations, selectOrganisation } = useOrganisation();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert("Name required", "Enter an organisation name.");
      return;
    }

    try {
      setSubmitting(true);

      const organisation = await createOrganisation(name, description);

      await refreshOrganisations();
      await selectOrganisation(organisation.id);

      resetTo("/(tabs)");
    } catch (error) {
      Alert.alert(
        "Creation failed",
        error instanceof Error
          ? error.message
          : "Unable to create organisation.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={21} color="#FFFFFF" />
          <Text style={styles.backText}>Back to organisations</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>NEW WORKSPACE</Text>
        <Text style={styles.title}>Create Organisation</Text>
        <Text style={styles.subtitle}>
          Set up a workspace to bring your event operations together.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>ORGANISATION NAME *</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. TEDxBMU"
            placeholderTextColor="#687580"
            style={styles.input}
            maxLength={100}
            autoCapitalize="words"
          />

          <Text style={styles.label}>DESCRIPTION</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="What is this organisation about?"
            placeholderTextColor="#687580"
            style={[styles.input, styles.textArea]}
            multiline
            numberOfLines={4}
            maxLength={500}
            textAlignVertical="top"
          />

          <TouchableOpacity
            style={[styles.createButton, submitting && styles.disabledButton]}
            onPress={handleCreate}
            disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#071014" />
            ) : (
              <>
                <Text style={styles.createButtonText}>Create Organisation</Text>
                <Ionicons name="arrow-forward" size={19} color="#071014" />
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 60,
    paddingBottom: 35,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 55,
  },
  backText: {
    color: "#A0ADB7",
    fontSize: 13,
    marginLeft: 9,
  },
  eyebrow: {
    color: "#20D9F5",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 12,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 27,
    fontWeight: "700",
  },
  subtitle: {
    color: "#87939E",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10,
  },
  form: {
    marginTop: 42,
  },
  label: {
    color: "#A0ADB7",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 11,
    marginTop: 22,
  },
  input: {
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "#293640",
    borderRadius: 11,
    paddingHorizontal: 15,
    paddingVertical: 15,
    color: "#FFFFFF",
    fontSize: 14,
  },
  textArea: {
    height: 115,
  },
  createButton: {
    backgroundColor: "#20D9F5",
    borderRadius: 12,
    padding: 17,
    marginTop: 35,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  disabledButton: {
    opacity: 0.6,
  },
  createButtonText: {
    color: "#071014",
    fontSize: 14,
    fontWeight: "800",
    marginRight: 9,
  },
});
