import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { PersonRow } from "../../components/PersonRow";
import { RoleSheet, type RoleOption } from "../../components/RoleSheet";
import { ScreenHeader } from "../../components/ScreenHeader";
import { useOrganisation } from "../../context/OrganisationContext";
import {
  createDepartment,
  getDepartments,
  type Department,
} from "../../lib/department";
import { showError } from "../../lib/errors";
import {
  disconnectRemovedMember,
  getMemberName,
  getMembers,
  removeMember,
  setMemberRole,
  type Member,
} from "../../lib/member";
import type { OrganisationRole } from "../../lib/organisation";
import { supabase } from "../../lib/supabase";

const ROLES: RoleOption<OrganisationRole>[] = [
  {
    role: "owner",
    label: "Owner",
    plural: "OWNERS",
    color: colors.accent.emerald,
    desc: "Full control, including roles, invitations and deleting.",
  },
  {
    role: "admin",
    label: "Admin",
    plural: "ADMINS",
    color: colors.accent.cyan,
    desc: "Manages events and voice channels, and can remove members.",
  },
  {
    role: "member",
    label: "Member",
    plural: "MEMBERS",
    color: colors.text.secondary,
    desc: "Views events and uses voice channels.",
  },
];

export default function TeamsScreen() {
  const router = useRouter();
  const { activeOrganisation, refreshOrganisations } = useOrganisation();
  const organisationId = activeOrganisation?.id;

  const [tab, setTab] = useState<"people" | "departments">("people");
  const [members, setMembers] = useState<Member[] | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [newDepartment, setNewDepartment] = useState("");
  const [myId, setMyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Member | null>(null);
  const [saving, setSaving] = useState(false);

  // Read inside loadMembers without making it reload when they change.
  const activeRef = useRef(activeOrganisation);
  activeRef.current = activeOrganisation;

  const loadMembers = useCallback(async () => {
    if (!organisationId) return;
    const isStale = () => activeRef.current?.id !== organisationId;

    try {
      const [list, departmentList, { data }] = await Promise.all([
        getMembers(organisationId),
        getDepartments(organisationId),
        supabase.auth.getSession(),
      ]);
      const userId = data.session?.user.id;
      if (isStale() || !userId) return;

      setError(null);
      setMyId(userId);
      setMembers(list);
      setDepartments(departmentList);

      // Someone may have changed our role or removed us. Reloading updates the
      // rest of the app, and leaves the workspace if we are no longer in it.
      const myRole = list.find((member) => member.userId === userId)?.role;
      if (myRole !== activeRef.current?.role) await refreshOrganisations();
    } catch (err) {
      if (isStale()) return;
      setError(err instanceof Error ? err.message : "Unable to load the team.");
    }
  }, [organisationId, refreshOrganisations]);

  useEffect(() => {
    setMembers(null);
    setDepartments([]);
    setNewDepartment("");
    setError(null);
    setSelected(null);
  }, [organisationId]);

  useFocusEffect(
    useCallback(() => {
      loadMembers();
    }, [loadMembers]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMembers();
    setRefreshing(false);
  };

  const me = members?.find((member) => member.userId === myId);
  const isOwner = me?.role === "owner";
  const canManageDepartments = isOwner || me?.role === "admin";

  const canRemove = (member: Member) =>
    member.userId !== myId &&
    (isOwner || (me?.role === "admin" && member.role === "member"));

  const handleCreateDepartment = async () => {
    if (!organisationId) return;

    try {
      setSaving(true);
      await createDepartment(organisationId, newDepartment);
      setNewDepartment("");
      await loadMembers();
    } catch (err) {
      showError("Department not created", err);
    } finally {
      setSaving(false);
    }
  };

  const describeDepartment = (department: Department) => {
    const leads = (members ?? [])
      .filter((member) => department.leadIds.includes(member.userId))
      .map(getMemberName);
    const count =
      department.memberIds.length === 1
        ? "1 person"
        : `${department.memberIds.length} people`;

    return leads.length > 0 ? `${count} · Led by ${leads.join(", ")}` : count;
  };

  const saveRole = async (member: Member, role: OrganisationRole) => {
    if (!organisationId) return;

    try {
      setSaving(true);
      await setMemberRole(organisationId, member.userId, role);
      setSelected(null);
    } catch (err) {
      showError("Role not changed", err);
    } finally {
      await loadMembers();
      setSaving(false);
    }
  };

  const handleRole = (member: Member, role: OrganisationRole) => {
    const isMe = member.userId === myId;

    if (role !== "owner" && !isMe) {
      saveRole(member, role);
      return;
    }

    Alert.alert(
      isMe ? "Give up ownership?" : `Make ${getMemberName(member)} an owner?`,
      isMe
        ? "Only another owner can make you an owner again."
        : "Owners have full control. They can remove you or delete the organisation.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: isMe ? "Give Up" : "Make Owner",
          style: "destructive",
          onPress: () => saveRole(member, role),
        },
      ],
    );
  };

  const handleRemove = (member: Member) => {
    if (!organisationId) return;
    const name = getMemberName(member);

    Alert.alert(
      `Remove ${name}?`,
      "They will lose access to this organisation, its events and its voice channels.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              setSaving(true);
              await removeMember(organisationId, member.userId);
              setSelected(null);

              if (!(await disconnectRemovedMember(organisationId, member.userId))) {
                Alert.alert(
                  `${name} was removed`,
                  "If they are in a voice channel now, they may still hear it until they leave.",
                );
              }
            } catch (err) {
              showError("Not removed", err);
            } finally {
              await loadMembers();
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  const handleLeave = () => {
    if (!organisationId || !myId) return;

    Alert.alert(
      `Leave ${activeOrganisation?.name}?`,
      "You will need a new invitation to come back.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Leave",
          style: "destructive",
          onPress: async () => {
            try {
              setSaving(true);
              await removeMember(organisationId, myId);
              // The root layout then leaves voice and opens the organisation list.
              await refreshOrganisations();
            } catch (err) {
              showError("Unable to leave", err);
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent.cyan}
          />
        }>
        <ScreenHeader title="Team" subtitle={activeOrganisation?.name} />

        <View style={styles.tabs}>
          {(["people", "departments"] as const).map((value) => (
            <TouchableOpacity
              key={value}
              style={[styles.tab, tab === value && styles.tabActive]}
              onPress={() => setTab(value)}
              accessibilityState={{ selected: tab === value }}>
              <Text
                style={[styles.tabText, tab === value && styles.tabTextActive]}>
                {value === "people" ? "People" : "Departments"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {error && (
          <View style={styles.notice}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={loadMembers}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        )}

        {!members && !error && (
          <ActivityIndicator style={styles.loading} color={colors.accent.cyan} />
        )}

        {tab === "people" && isOwner && (
          <TouchableOpacity
            style={styles.inviteButton}
            onPress={() =>
              router.push({ pathname: "/invitations", params: { organisationId } })
            }>
            <Ionicons
              name="person-add-outline"
              size={18}
              color={colors.accent.cyan}
            />
            <Text style={styles.inviteText}>Invite people</Text>
          </TouchableOpacity>
        )}

        {tab === "people" &&
          members &&
          ROLES.map(({ role, plural, color }) => {
            const group = members.filter((member) => member.role === role);
            if (group.length === 0) return null;

            return (
              <View key={role} style={styles.group}>
                <Text style={styles.groupTitle}>
                  {plural} ({group.length})
                </Text>

                {group.map((member) => (
                  <PersonRow
                    key={member.userId}
                    member={member}
                    isMe={member.userId === myId}
                    color={color}
                    onPress={
                      isOwner || canRemove(member)
                        ? () => setSelected(member)
                        : undefined
                    }
                  />
                ))}
              </View>
            );
          })}

        {tab === "people" && me && (
          <TouchableOpacity
            style={styles.leaveButton}
            onPress={handleLeave}
            disabled={saving}>
            <Text style={styles.dangerText}>Leave organisation</Text>
          </TouchableOpacity>
        )}

        {tab === "departments" && members && (
          <View style={styles.group}>
            {canManageDepartments && (
              <View style={styles.newDepartment}>
                <TextInput
                  style={styles.input}
                  value={newDepartment}
                  onChangeText={setNewDepartment}
                  placeholder="New department name"
                  placeholderTextColor={colors.text.muted}
                  maxLength={60}
                  onSubmitEditing={handleCreateDepartment}
                />
                <TouchableOpacity
                  style={styles.addButton}
                  disabled={saving || !newDepartment.trim()}
                  onPress={handleCreateDepartment}>
                  {saving ? (
                    <ActivityIndicator color={colors.accent.cyan} />
                  ) : (
                    <Text style={styles.inviteText}>Add</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {departments.length === 0 && (
              <Text style={styles.departmentInfo}>No departments yet.</Text>
            )}

            {departments.map((department) => (
              <TouchableOpacity
                key={department.id}
                style={styles.department}
                onPress={() =>
                  router.push({
                    pathname: "/department",
                    params: {
                      departmentId: department.id,
                      name: department.name,
                    },
                  })
                }>
                <View style={styles.departmentText}>
                  <Text style={styles.departmentName}>{department.name}</Text>
                  <Text style={styles.departmentInfo}>
                    {describeDepartment(department)}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.text.muted}
                />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      <RoleSheet
        name={selected && getMemberName(selected)}
        roles={isOwner ? ROLES : []}
        currentRole={selected?.role ?? null}
        saving={saving}
        onSelect={(role) => selected && handleRole(selected, role)}
        removeLabel="Remove from organisation"
        onRemove={
          selected && canRemove(selected)
            ? () => handleRemove(selected)
            : undefined
        }
        onClose={() => setSelected(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface.bg },
  content: { paddingBottom: spacing[8] },
  loading: { marginTop: spacing[8] },
  notice: {
    margin: spacing[4],
    padding: spacing[4],
    gap: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  errorText: { color: colors.accent.rose, fontSize: typography.fontSize.sm },
  retryText: { color: colors.accent.cyan, fontWeight: "700" },
  inviteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    marginHorizontal: spacing[4],
    marginTop: spacing[4],
    padding: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
  inviteText: { color: colors.accent.cyan, fontWeight: "700" },
  group: { marginTop: spacing[6], paddingHorizontal: spacing[4] },
  groupTitle: {
    marginBottom: spacing[2],
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 1,
  },
  tabs: {
    flexDirection: "row",
    gap: spacing[2],
    marginHorizontal: spacing[4],
    marginTop: spacing[4],
  },
  tab: {
    flex: 1,
    padding: spacing[3],
    alignItems: "center",
    borderRadius: radius.md,
    backgroundColor: colors.surface.card,
  },
  tabActive: { backgroundColor: "rgba(0, 229, 255, 0.12)" },
  tabText: { color: colors.text.muted, fontWeight: "700" },
  tabTextActive: { color: colors.accent.cyan },
  newDepartment: {
    flexDirection: "row",
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  input: {
    flex: 1,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
    color: colors.text.primary,
  },
  addButton: {
    minWidth: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
  department: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing[2],
    padding: spacing[4],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  departmentText: { flex: 1 },
  departmentName: { color: colors.text.primary, fontWeight: "700" },
  departmentInfo: {
    marginTop: 2,
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
  },
  leaveButton: { marginTop: spacing[6], padding: spacing[4], alignItems: "center" },
  dangerText: { color: colors.accent.rose, fontWeight: "700" },
});
