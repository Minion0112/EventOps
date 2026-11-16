/**
 * TEMPORARY DIAGNOSTIC SCREEN — Organisation Management Workflow Test
 *
 * Purpose : Verify that createOrganisation() and getMyOrganisations() work
 *           end-to-end against the live Supabase backend.
 *
 * Access  : Navigate here directly via /organisation-test.
 *           This route is NOT linked from any production navigation.
 *
 * Remove  : Delete this file once Stage 1 organisation flows are verified.
 */

import React, { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, typography, radius } from "@event-ops/config";
import {
  createOrganisation,
  getMyOrganisations,
} from "../lib/organisation";
import type { Organisation } from "../lib/organisation";

// ─── Constants ────────────────────────────────────────────────────────────────

const TEST_ORG_NAME = "EventOps Test Organisation";
const TEST_ORG_DESC = "Temporary organisation workflow test";

// ─── Types ────────────────────────────────────────────────────────────────────

type OpStatus = "idle" | "loading" | "success" | "error";

interface OpState {
  status: OpStatus;
  message: string;
}

const idleState: OpState = { status: "idle", message: "" };

// ─── Component ────────────────────────────────────────────────────────────────

export default function OrganisationTestScreen() {
  const router = useRouter();

  const [fetchState, setFetchState] = useState<OpState>(idleState);
  const [createState, setCreateState] = useState<OpState>(idleState);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  async function handleFetch() {
    setFetchState({ status: "loading", message: "" });
    setOrganisations([]);

    try {
      const result = await getMyOrganisations();
      setOrganisations(result);
      setFetchState({
        status: "success",
        message:
          result.length === 0
            ? "No organisations found for this account."
            : `${result.length} organisation${result.length === 1 ? "" : "s"} retrieved.`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown error during fetch.";
      console.error("ORG TEST — FETCH ERROR:", err);
      setFetchState({ status: "error", message });
    }
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  async function handleCreate() {
    setCreateState({ status: "loading", message: "" });

    try {
      // 1. Fetch the current list first to guard against duplicate creation.
      const existing = await getMyOrganisations();

      const duplicate = existing.find(
        (org) => org.name.trim().toLowerCase() === TEST_ORG_NAME.toLowerCase(),
      );

      if (duplicate) {
        setCreateState({
          status: "error",
          message: `"${TEST_ORG_NAME}" already exists (ID: ${duplicate.id}). Skipping creation to avoid duplicate.`,
        });
        // Reflect the current list in the fetch panel as a side-effect.
        setOrganisations(existing);
        setFetchState({
          status: "success",
          message: `${existing.length} organisation${existing.length === 1 ? "" : "s"} retrieved.`,
        });
        return;
      }

      // 2. Create the test organisation.
      const created = await createOrganisation(TEST_ORG_NAME, TEST_ORG_DESC);

      setCreateState({
        status: "success",
        message: `Organisation created successfully.\nID: ${created.id}`,
      });

      // 3. Refresh the fetch panel automatically.
      const refreshed = await getMyOrganisations();
      setOrganisations(refreshed);
      setFetchState({
        status: "success",
        message: `${refreshed.length} organisation${refreshed.length === 1 ? "" : "s"} retrieved.`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown error during creation.";
      console.error("ORG TEST — CREATE ERROR:", err);
      setCreateState({ status: "error", message });
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={21} color={colors.text.primary} />
        </TouchableOpacity>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>ORG TEST</Text>
          <Text style={styles.headerSubtitle}>DIAGNOSTIC — TEMPORARY</Text>
        </View>

        <View style={styles.diagnosticBadge}>
          <Text style={styles.diagnosticBadgeText}>DEV</Text>
        </View>
      </View>

      {/* ── Warning banner ── */}
      <View style={styles.warningBanner}>
        <Ionicons
          name="warning-outline"
          size={16}
          color={colors.accent.amber}
        />
        <Text style={styles.warningText}>
          Temporary diagnostic screen. Remove before production release.
        </Text>
      </View>

      {/* ── Section: Create ── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>CREATE ORGANISATION</Text>
        <Text style={styles.sectionDesc}>
          Calls{" "}
          <Text style={styles.code}>createOrganisation()</Text> with the fixed
          test name below. Checks for duplicates before inserting.
        </Text>

        <View style={styles.infoRow}>
          <Ionicons
            name="business-outline"
            size={14}
            color={colors.text.muted}
          />
          <Text style={styles.infoText}>
            Name:{" "}
            <Text style={styles.infoValue}>{TEST_ORG_NAME}</Text>
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons
            name="document-text-outline"
            size={14}
            color={colors.text.muted}
          />
          <Text style={styles.infoText}>
            Desc:{" "}
            <Text style={styles.infoValue}>{TEST_ORG_DESC}</Text>
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.button,
            styles.buttonPrimary,
            createState.status === "loading" && styles.buttonDisabled,
          ]}
          onPress={handleCreate}
          activeOpacity={0.75}
          disabled={createState.status === "loading"}
        >
          {createState.status === "loading" ? (
            <ActivityIndicator size="small" color={colors.text.inverse} />
          ) : (
            <Ionicons name="add-circle-outline" size={18} color={colors.text.inverse} />
          )}
          <Text style={styles.buttonText}>
            {createState.status === "loading"
              ? "Creating..."
              : "Create Test Organisation"}
          </Text>
        </TouchableOpacity>

        <OpResult state={createState} />
      </View>

      {/* ── Divider ── */}
      <View style={styles.divider} />

      {/* ── Section: Fetch ── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>FETCH MY ORGANISATIONS</Text>
        <Text style={styles.sectionDesc}>
          Calls{" "}
          <Text style={styles.code}>getMyOrganisations()</Text> and displays
          every organisation this account belongs to.
        </Text>

        <TouchableOpacity
          style={[
            styles.button,
            styles.buttonSecondary,
            fetchState.status === "loading" && styles.buttonDisabled,
          ]}
          onPress={handleFetch}
          activeOpacity={0.75}
          disabled={fetchState.status === "loading"}
        >
          {fetchState.status === "loading" ? (
            <ActivityIndicator size="small" color={colors.accent.cyan} />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={colors.accent.cyan} />
          )}
          <Text style={[styles.buttonText, styles.buttonTextSecondary]}>
            {fetchState.status === "loading"
              ? "Fetching..."
              : "Fetch My Organisations"}
          </Text>
        </TouchableOpacity>

        <OpResult state={fetchState} />

        {/* Organisation list */}
        {organisations.length > 0 && (
          <View style={styles.orgList}>
            {organisations.map((org) => (
              <OrgCard key={org.id} org={org} />
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function OpResult({ state }: { state: OpState }) {
  if (state.status === "idle") return null;

  if (state.status === "loading") {
    return (
      <View style={styles.resultRow}>
        <ActivityIndicator size="small" color={colors.accent.cyan} />
        <Text style={styles.resultMuted}>Working…</Text>
      </View>
    );
  }

  const isError = state.status === "error";

  return (
    <View
      style={[
        styles.resultBanner,
        isError ? styles.resultBannerError : styles.resultBannerSuccess,
      ]}
    >
      <Ionicons
        name={isError ? "close-circle-outline" : "checkmark-circle-outline"}
        size={16}
        color={isError ? colors.accent.rose : colors.accent.emerald}
      />
      <Text
        style={[
          styles.resultText,
          isError ? styles.resultTextError : styles.resultTextSuccess,
        ]}
      >
        {state.message}
      </Text>
    </View>
  );
}

function OrgCard({ org }: { org: Organisation }) {
  const roleColor =
    org.role === "owner"
      ? colors.accent.cyan
      : org.role === "admin"
        ? colors.accent.amber
        : colors.text.secondary;

  const roleIcon =
    org.role === "owner"
      ? "shield-checkmark-outline"
      : org.role === "admin"
        ? "shield-outline"
        : "person-outline";

  return (
    <View style={styles.orgCard}>
      {/* Name + role badge */}
      <View style={styles.orgCardHeader}>
        <Text style={styles.orgName} numberOfLines={1}>
          {org.name}
        </Text>
        <View style={[styles.roleBadge, { borderColor: roleColor }]}>
          <Ionicons name={roleIcon as any} size={11} color={roleColor} />
          <Text style={[styles.roleBadgeText, { color: roleColor }]}>
            {org.role.toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Description */}
      {org.description ? (
        <Text style={styles.orgDesc} numberOfLines={2}>
          {org.description}
        </Text>
      ) : null}

      {/* Metadata rows */}
      <View style={styles.orgMeta}>
        <MetaRow label="ID" value={org.id} />
        <MetaRow
          label="Created"
          value={new Date(org.createdAt).toLocaleString()}
        />
      </View>
    </View>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaRow}>
      <Text style={styles.metaLabel}>{label}:</Text>
      <Text style={styles.metaValue} numberOfLines={1} ellipsizeMode="middle">
        {value}
      </Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
  },
  content: {
    paddingBottom: spacing[12],
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingTop: spacing[12],
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surface.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.bold as any,
    color: colors.text.primary,
    letterSpacing: 1.5,
  },
  headerSubtitle: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.medium as any,
    color: colors.accent.amber,
    letterSpacing: 1,
    marginTop: 1,
  },
  diagnosticBadge: {
    paddingHorizontal: spacing[2],
    paddingVertical: 3,
    borderRadius: radius.xs,
    backgroundColor: colors.surface.elevated,
    borderWidth: 1,
    borderColor: colors.accent.amber,
  },
  diagnosticBadgeText: {
    fontSize: 10,
    fontWeight: typography.fontWeight.bold as any,
    color: colors.accent.amber,
    letterSpacing: 1,
  },

  // Warning
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    marginHorizontal: spacing[5],
    marginTop: spacing[4],
    padding: spacing[3],
    backgroundColor: colors.surface.card,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.accent.amber,
  },
  warningText: {
    flex: 1,
    fontSize: typography.fontSize.sm,
    color: colors.accent.amber,
    lineHeight: 18,
  },

  // Sections
  section: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[6],
  },
  sectionTitle: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.bold as any,
    color: colors.text.secondary,
    letterSpacing: 1.5,
    marginBottom: spacing[2],
  },
  sectionDesc: {
    fontSize: typography.fontSize.sm,
    color: colors.text.muted,
    lineHeight: 20,
    marginBottom: spacing[4],
  },
  code: {
    fontFamily: "monospace",
    color: colors.accent.cyan,
    fontSize: typography.fontSize.sm,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    marginBottom: spacing[2],
  },
  infoText: {
    fontSize: typography.fontSize.sm,
    color: colors.text.muted,
  },
  infoValue: {
    color: colors.text.secondary,
    fontWeight: typography.fontWeight.medium as any,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border.subtle,
    marginHorizontal: spacing[5],
    marginTop: spacing[6],
  },

  // Buttons
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    paddingVertical: spacing[4],
    paddingHorizontal: spacing[5],
    borderRadius: radius.md,
    marginTop: spacing[2],
    marginBottom: spacing[4],
  },
  buttonPrimary: {
    backgroundColor: colors.accent.cyan,
  },
  buttonSecondary: {
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold as any,
    color: colors.text.inverse,
    letterSpacing: 0.5,
  },
  buttonTextSecondary: {
    color: colors.accent.cyan,
  },

  // Result banners
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  resultMuted: {
    fontSize: typography.fontSize.sm,
    color: colors.text.muted,
  },
  resultBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radius.sm,
    borderWidth: 1,
    marginBottom: spacing[4],
  },
  resultBannerSuccess: {
    backgroundColor: "#071a12",
    borderColor: colors.accent.emerald,
  },
  resultBannerError: {
    backgroundColor: "#1a0710",
    borderColor: colors.accent.rose,
  },
  resultText: {
    flex: 1,
    fontSize: typography.fontSize.sm,
    lineHeight: 20,
  },
  resultTextSuccess: {
    color: colors.accent.emerald,
  },
  resultTextError: {
    color: colors.accent.rose,
  },

  // Organisation list
  orgList: {
    gap: spacing[3],
  },
  orgCard: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    padding: spacing[4],
  },
  orgCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
    marginBottom: spacing[2],
  },
  orgName: {
    flex: 1,
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.semibold as any,
    color: colors.text.primary,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing[2],
    paddingVertical: 3,
    borderRadius: radius.xs,
    borderWidth: 1,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: typography.fontWeight.bold as any,
    letterSpacing: 0.8,
  },
  orgDesc: {
    fontSize: typography.fontSize.sm,
    color: colors.text.muted,
    lineHeight: 18,
    marginBottom: spacing[3],
  },
  orgMeta: {
    gap: spacing[1],
    paddingTop: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  metaRow: {
    flexDirection: "row",
    gap: spacing[2],
  },
  metaLabel: {
    fontSize: typography.fontSize.xs,
    color: colors.text.dim,
    fontWeight: typography.fontWeight.medium as any,
    width: 56,
  },
  metaValue: {
    flex: 1,
    fontSize: typography.fontSize.xs,
    color: colors.text.muted,
    fontFamily: "monospace",
  },
});
