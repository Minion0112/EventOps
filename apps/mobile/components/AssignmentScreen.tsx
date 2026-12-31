import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, typography } from "@event-ops/config";

import { useOrganisation } from "../context/OrganisationContext";
import {
  getAssignments,
  setAssignment,
  type AssignmentGroup,
} from "../lib/assignment";
import { showError } from "../lib/errors";
import { getMemberName, getMembers, type Member } from "../lib/member";
import { supabase } from "../lib/supabase";
import { PersonRow } from "./PersonRow";
import { RoleSheet, type RoleOption } from "./RoleSheet";

interface AssignmentScreenProps<Role extends string> {
  kind: AssignmentGroup["kind"];
  id: string;
  title: string;
  eyebrow: string;
  roles: RoleOption<Role>[];
  removeLabel: string;
  /** Shown to people who cannot manage when there is nobody to list. */
  emptyText: string;
  /** Extra controls for owners and admins, below the list. */
  footer?: React.ReactNode;
}

/** Lists who is on an event team or in a department, and lets admins edit it. */
export function AssignmentScreen<Role extends string>({
  kind,
  id,
  title,
  eyebrow,
  roles,
  removeLabel,
  emptyText,
  footer,
}: AssignmentScreenProps<Role>) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeOrganisation } = useOrganisation();
  const organisationId = activeOrganisation?.id;
  const canManage =
    activeOrganisation?.role === "owner" ||
    activeOrganisation?.role === "admin";

  const [members, setMembers] = useState<Member[] | null>(null);
  const [assigned, setAssigned] = useState<Record<string, string>>({});
  const [myId, setMyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Member | null>(null);
  const [saving, setSaving] = useState(false);

  const group = useMemo<AssignmentGroup | null>(
    () => (organisationId ? { kind, id, organisationId } : null),
    [kind, id, organisationId],
  );

  const load = useCallback(async () => {
    if (!group) return;

    try {
      const [list, assignments, { data }] = await Promise.all([
        getMembers(group.organisationId),
        getAssignments(group),
        supabase.auth.getSession(),
      ]);

      setMembers(list);
      setAssigned(assignments);
      setMyId(data.session?.user.id ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the team.");
    }
  }, [group]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const save = async (member: Member, role: Role | null) => {
    if (!group) return;

    try {
      setSaving(true);
      await setAssignment(
        group,
        member.userId,
        assigned[member.userId] ?? null,
        role,
      );
      setSelected(null);
    } catch (err) {
      showError("Not saved", err);
    } finally {
      await load();
      setSaving(false);
    }
  };

  const unassigned = canManage
    ? (members ?? []).filter((member) => !assigned[member.userId])
    : [];
  const isEmpty = members && !members.some((member) => assigned[member.userId]);
  const currentRole = selected
    ? ((assigned[selected.userId] as Role | undefined) ?? null)
    : null;

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing[4] },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent.cyan}
          />
        }>
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Text style={styles.link}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>

        {error && (
          <>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={load}>
              <Text style={styles.link}>Try again</Text>
            </TouchableOpacity>
          </>
        )}

        {!members && !error && (
          <ActivityIndicator style={styles.loading} color={colors.accent.cyan} />
        )}

        {isEmpty && (
          <Text style={styles.muted}>
            {canManage ? "Nobody yet. Tap someone below to add them." : emptyText}
          </Text>
        )}

        {members &&
          roles.map(({ role, plural, color }) => {
            const people = members.filter(
              (member) => assigned[member.userId] === role,
            );
            if (people.length === 0) return null;

            return (
              <React.Fragment key={role}>
                <Text style={styles.groupTitle}>
                  {plural} ({people.length})
                </Text>
                {people.map((member) => (
                  <PersonRow
                    key={member.userId}
                    member={member}
                    isMe={member.userId === myId}
                    color={color}
                    onPress={canManage ? () => setSelected(member) : undefined}
                  />
                ))}
              </React.Fragment>
            );
          })}

        {unassigned.length > 0 && (
          <>
            <Text style={styles.groupTitle}>
              NOT ASSIGNED ({unassigned.length})
            </Text>
            {unassigned.map((member) => (
              <PersonRow
                key={member.userId}
                member={member}
                isMe={member.userId === myId}
                color={colors.text.muted}
                icon="add"
                onPress={() => setSelected(member)}
              />
            ))}
          </>
        )}

        {canManage && footer}
      </ScrollView>

      <RoleSheet
        name={selected && getMemberName(selected)}
        roles={roles}
        currentRole={currentRole}
        saving={saving}
        onSelect={(role) => selected && save(selected, role)}
        removeLabel={removeLabel}
        onRemove={
          selected && currentRole ? () => save(selected, null) : undefined
        }
        onClose={() => setSelected(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface.bg },
  content: { paddingHorizontal: spacing[4], paddingBottom: spacing[8] },
  back: { alignSelf: "flex-start", marginBottom: spacing[6] },
  link: { color: colors.accent.cyan, fontWeight: "700" },
  eyebrow: {
    color: colors.accent.cyan,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: {
    marginTop: spacing[2],
    marginBottom: spacing[2],
    color: colors.text.primary,
    fontSize: typography.fontSize["2xl"],
    fontWeight: "700",
  },
  loading: { marginTop: spacing[8] },
  errorText: {
    marginVertical: spacing[3],
    color: colors.accent.rose,
    fontSize: typography.fontSize.sm,
  },
  muted: {
    marginTop: spacing[2],
    color: colors.text.muted,
    fontSize: typography.fontSize.sm,
  },
  groupTitle: {
    marginTop: spacing[6],
    marginBottom: spacing[2],
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 1,
  },
});
