import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { ScreenHeader } from "../../components/ScreenHeader";
import { useOrganisation } from "../../context/OrganisationContext";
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

const ROLES: {
  role: OrganisationRole;
  label: string;
  plural: string;
  color: string;
  desc: string;
}[] = [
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

function showError(title: string, error: unknown) {
  Alert.alert(
    title,
    error instanceof Error ? error.message : "Please try again.",
  );
}

export default function TeamsScreen() {
  const router = useRouter();
  const { activeOrganisation, refreshOrganisations } = useOrganisation();
  const organisationId = activeOrganisation?.id;

  const [members, setMembers] = useState<Member[] | null>(null);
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
      const [list, { data }] = await Promise.all([
        getMembers(organisationId),
        supabase.auth.getSession(),
      ]);
      const userId = data.session?.user.id;
      if (isStale() || !userId) return;

      setError(null);
      setMyId(userId);
      setMembers(list);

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

  const canRemove = (member: Member) =>
    member.userId !== myId &&
    (isOwner || (me?.role === "admin" && member.role === "member"));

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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent.cyan}
          />
        }>
        <ScreenHeader title="Team" subtitle={activeOrganisation?.name} />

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

        {isOwner && (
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

        {members &&
          ROLES.map(({ role, plural, color }) => {
            const group = members.filter((member) => member.role === role);
            if (group.length === 0) return null;

            return (
              <View key={role} style={styles.group}>
                <Text style={styles.groupTitle}>
                  {plural} ({group.length})
                </Text>

                {group.map((member) => {
                  const name = getMemberName(member);
                  const canManage = isOwner || canRemove(member);

                  return (
                    <TouchableOpacity
                      key={member.userId}
                      style={styles.row}
                      disabled={!canManage}
                      onPress={() => setSelected(member)}
                      accessibilityLabel={
                        canManage ? `Manage ${name}` : undefined
                      }>
                      <View style={[styles.avatar, { borderColor: color }]}>
                        <Text style={[styles.avatarText, { color }]}>
                          {name.charAt(0).toUpperCase()}
                        </Text>
                      </View>

                      <View style={styles.rowInfo}>
                        <Text style={styles.name} numberOfLines={1}>
                          {name}
                          {member.userId === myId ? " (you)" : ""}
                        </Text>
                        {member.name && member.email && (
                          <Text style={styles.email} numberOfLines={1}>
                            {member.email}
                          </Text>
                        )}
                      </View>

                      {canManage && (
                        <Ionicons
                          name="ellipsis-vertical"
                          size={18}
                          color={colors.text.muted}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            );
          })}

        {me && (
          <TouchableOpacity
            style={styles.leaveButton}
            onPress={handleLeave}
            disabled={saving}>
            <Text style={styles.dangerText}>Leave organisation</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <Modal
        visible={selected !== null}
        transparent
        animationType="fade"
        onRequestClose={() => !saving && setSelected(null)}>
        <Pressable
          style={styles.backdrop}
          onPress={() => !saving && setSelected(null)}>
          {selected && (
            // Taps inside the sheet must not reach the backdrop and close it.
            <Pressable style={styles.sheet}>
              <Text style={styles.sheetTitle} numberOfLines={1}>
                {getMemberName(selected)}
              </Text>

              {isOwner &&
                ROLES.map(({ role, label, color, desc }) => {
                  const current = selected.role === role;

                  return (
                    <TouchableOpacity
                      key={role}
                      style={[styles.option, current && { borderColor: color }]}
                      disabled={saving || current}
                      onPress={() => handleRole(selected, role)}>
                      <View style={styles.rowInfo}>
                        <Text style={[styles.name, current && { color }]}>
                          {label}
                        </Text>
                        <Text style={styles.email}>{desc}</Text>
                      </View>
                      {current && (
                        <Ionicons name="checkmark" size={20} color={color} />
                      )}
                    </TouchableOpacity>
                  );
                })}

              {canRemove(selected) && (
                <TouchableOpacity
                  style={styles.sheetButton}
                  disabled={saving}
                  onPress={() => handleRemove(selected)}>
                  <Text style={styles.dangerText}>Remove from organisation</Text>
                </TouchableOpacity>
              )}

              {saving ? (
                <ActivityIndicator
                  style={styles.sheetButton}
                  color={colors.accent.cyan}
                />
              ) : (
                <TouchableOpacity
                  style={styles.sheetButton}
                  onPress={() => setSelected(null)}>
                  <Text style={styles.closeText}>Close</Text>
                </TouchableOpacity>
              )}
            </Pressable>
          )}
        </Pressable>
      </Modal>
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    marginBottom: spacing[2],
    padding: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontWeight: "700" },
  rowInfo: { flex: 1 },
  name: {
    color: colors.text.primary,
    fontSize: typography.fontSize.sm,
    fontWeight: "700",
  },
  email: {
    marginTop: 2,
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
  },
  leaveButton: { marginTop: spacing[6], padding: spacing[4], alignItems: "center" },
  dangerText: { color: colors.accent.rose, fontWeight: "700" },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.65)",
  },
  sheet: {
    padding: spacing[4],
    paddingBottom: spacing[8],
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: colors.surface.subtle,
  },
  sheetTitle: {
    marginBottom: spacing[3],
    color: colors.text.primary,
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing[2],
    padding: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  sheetButton: { marginTop: spacing[2], padding: spacing[3], alignItems: "center" },
  closeText: { color: colors.text.secondary, fontWeight: "700" },
});
