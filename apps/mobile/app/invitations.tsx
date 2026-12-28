import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@event-ops/config";

import { useOrganisation } from "../context/OrganisationContext";
import {
  acceptInvitation,
  declineInvitation,
  getMyInvitations,
  getOrganisationInvitations,
  inviteMemberByEmail,
  revokeInvitation,
  type IncomingInvitation,
  type InvitationStatus,
  type SentInvitation,
} from "../lib/invitation";
import { resetTo } from "../lib/navigation";

const STATUS_META: Record<
  InvitationStatus,
  { label: string; color: string; bg: string }
> = {
  pending: {
    label: "PENDING",
    color: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.14)",
  },
  accepted: {
    label: "ACCEPTED",
    color: "#10B981",
    bg: "rgba(16, 185, 129, 0.14)",
  },
  declined: {
    label: "DECLINED",
    color: "#FB7185",
    bg: "rgba(251, 113, 133, 0.14)",
  },
  revoked: {
    label: "REVOKED",
    color: "#94A3B8",
    bg: "rgba(148, 163, 184, 0.14)",
  },
  expired: {
    label: "EXPIRED",
    color: "#64748B",
    bg: "rgba(100, 116, 139, 0.14)",
  },
};

export default function InvitationsScreen() {
  const router = useRouter();
  const { organisationId: paramOrganisationId } = useLocalSearchParams<{
    organisationId?: string;
  }>();

  const {
    organisations,
    activeOrganisation,
    refreshOrganisations,
    selectOrganisation,
  } = useOrganisation();

  const ownedOrganisations = useMemo(
    () => organisations.filter((org) => org.role === "owner"),
    [organisations],
  );

  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<IncomingInvitation[]>([]);
  const [sent, setSent] = useState<SentInvitation[]>([]);
  const [loadingIncoming, setLoadingIncoming] = useState(true);
  const [loadingSent, setLoadingSent] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);

  // Pick a sensible default owned organisation for sending/viewing invites
  useEffect(() => {
    if (ownedOrganisations.length === 0) {
      setSelectedOrgId(null);
      return;
    }

    if (
      paramOrganisationId &&
      ownedOrganisations.some((o) => o.id === paramOrganisationId)
    ) {
      setSelectedOrgId(paramOrganisationId);
      return;
    }

    if (
      selectedOrgId &&
      ownedOrganisations.some((o) => o.id === selectedOrgId)
    ) {
      return;
    }

    if (
      activeOrganisation &&
      ownedOrganisations.some((o) => o.id === activeOrganisation.id)
    ) {
      setSelectedOrgId(activeOrganisation.id);
      return;
    }

    setSelectedOrgId(ownedOrganisations[0].id);
  }, [ownedOrganisations, paramOrganisationId, activeOrganisation, selectedOrgId]);

  const loadIncoming = useCallback(async () => {
    try {
      setError(null);
      const list = await getMyInvitations();
      setIncoming(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load invitations.",
      );
    } finally {
      setLoadingIncoming(false);
    }
  }, []);

  const loadSent = useCallback(async (orgId: string | null) => {
    if (!orgId) {
      setSent([]);
      return;
    }

    try {
      setLoadingSent(true);
      const list = await getOrganisationInvitations(orgId);
      setSent(list);
    } catch (err) {
      console.error("LOAD SENT INVITATIONS ERROR:", err);
    } finally {
      setLoadingSent(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    await Promise.all([loadIncoming(), loadSent(selectedOrgId)]);
  }, [loadIncoming, loadSent, selectedOrgId]);

  useFocusEffect(
    useCallback(() => {
      loadIncoming();
    }, [loadIncoming]),
  );

  useEffect(() => {
    loadSent(selectedOrgId);
  }, [selectedOrgId, loadSent]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const handleAccept = async (invitation: IncomingInvitation) => {
    try {
      setActingId(invitation.id);
      const organisationId = await acceptInvitation(invitation.id);
      await refreshOrganisations();
      await selectOrganisation(organisationId);
      await loadIncoming();

      Alert.alert(
        "Invitation Accepted",
        `You have joined ${invitation.organisationName}.`,
        [
          {
            text: "Open Workspace",
            onPress: () => resetTo("/(tabs)"),
          },
          {
            text: "Stay Here",
            style: "cancel",
          },
        ],
      );
    } catch (err) {
      Alert.alert(
        "Unable to Accept",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setActingId(null);
    }
  };

  const handleDecline = (invitation: IncomingInvitation) => {
    Alert.alert(
      "Decline Invitation",
      `Decline invitation to join "${invitation.organisationName}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Decline",
          style: "destructive",
          onPress: async () => {
            try {
              setActingId(invitation.id);
              await declineInvitation(invitation.id);
              await loadIncoming();
            } catch (err) {
              Alert.alert(
                "Unable to Decline",
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setActingId(null);
            }
          },
        },
      ],
    );
  };

  const handleSendInvite = async () => {
    if (!selectedOrgId) {
      Alert.alert("Select Organisation", "Choose an organisation you own.");
      return;
    }

    if (!inviteEmail.trim()) {
      Alert.alert("Email Required", "Enter the person's email address.");
      return;
    }

    try {
      setSendingInvite(true);
      await inviteMemberByEmail(selectedOrgId, inviteEmail);
      const targetEmail = inviteEmail.trim().toLowerCase();
      setInviteEmail("");
      await loadSent(selectedOrgId);

      Alert.alert(
        "Invitation Sent",
        `An invitation has been sent to ${targetEmail}. It will appear in their Invitations section when they sign in.`,
      );
    } catch (err) {
      Alert.alert(
        "Invitation Failed",
        err instanceof Error ? err.message : "Unable to send invitation.",
      );
    } finally {
      setSendingInvite(false);
    }
  };

  const handleRevoke = (invitation: SentInvitation) => {
    Alert.alert(
      "Revoke Invitation",
      `Revoke pending invitation for ${invitation.invitedEmail}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Revoke",
          style: "destructive",
          onPress: async () => {
            try {
              setActingId(invitation.id);
              await revokeInvitation(invitation.id);
              await loadSent(selectedOrgId);
            } catch (err) {
              Alert.alert(
                "Revoke Failed",
                err instanceof Error ? err.message : "Unable to revoke invite.",
              );
            } finally {
              setActingId(null);
            }
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#20D9F5"
          />
        }>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>TEAM ONBOARDING</Text>
        <Text style={styles.title}>Invitations</Text>
        <Text style={styles.subtitle}>
          Review workspace invitations sent to your account or invite members to
          your organisations.
        </Text>

        {/* Incoming Invitations Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>PENDING FOR YOU</Text>
          <Text style={styles.count}>{incoming.length}</Text>
        </View>

        {loadingIncoming ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#20D9F5" />
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={loadIncoming}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : incoming.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="mail-open-outline" size={32} color="#687580" />
            <Text style={styles.emptyTitle}>No pending invitations</Text>
            <Text style={styles.emptyDescription}>
              When an organisation owner invites your email, it will show up
              here.
            </Text>
          </View>
        ) : (
          incoming.map((inv) => {
            const isActing = actingId === inv.id;

            return (
              <View key={inv.id} style={styles.inviteCard}>
                <View style={styles.inviteTop}>
                  <View style={styles.orgIcon}>
                    <Ionicons
                      name="mail-unread-outline"
                      size={20}
                      color="#20D9F5"
                    />
                  </View>

                  <View style={styles.inviteInfo}>
                    <Text style={styles.orgName}>{inv.organisationName}</Text>
                    <Text style={styles.metaText}>
                      Invited by{" "}
                      {inv.invitedByName ||
                        inv.invitedByEmail ||
                        "Organisation Owner"}
                    </Text>
                    {inv.organisationDescription ? (
                      <Text style={styles.orgDesc} numberOfLines={2}>
                        {inv.organisationDescription}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <Text style={styles.expiryText}>
                  Expires {new Date(inv.expiresAt).toLocaleDateString()}
                </Text>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[
                      styles.declineButton,
                      isActing && styles.disabledButton,
                    ]}
                    onPress={() => handleDecline(inv)}
                    disabled={isActing}>
                    <Text style={styles.declineText}>Decline</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.acceptButton,
                      isActing && styles.disabledButton,
                    ]}
                    onPress={() => handleAccept(inv)}
                    disabled={isActing}>
                    {isActing ? (
                      <ActivityIndicator size="small" color="#071014" />
                    ) : (
                      <Text style={styles.acceptText}>Accept & Join</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        {/* Owner Invite Section */}
        {ownedOrganisations.length > 0 && (
          <View style={styles.ownerSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>INVITE TO ORGANISATION</Text>
              <Text style={styles.ownerBadge}>OWNER</Text>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.label}>ORGANISATION</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.orgChipsRow}>
                {ownedOrganisations.map((org) => {
                  const selected = org.id === selectedOrgId;
                  return (
                    <TouchableOpacity
                      key={org.id}
                      style={[
                        styles.orgChip,
                        selected && styles.orgChipSelected,
                      ]}
                      onPress={() => setSelectedOrgId(org.id)}>
                      <Text
                        style={[
                          styles.orgChipText,
                          selected && styles.orgChipTextSelected,
                        ]}>
                        {org.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.label}>MEMBER EMAIL ID *</Text>
              <TextInput
                value={inviteEmail}
                onChangeText={setInviteEmail}
                placeholder="teammate@example.com"
                placeholderTextColor="#687580"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />

              <TouchableOpacity
                style={[
                  styles.sendButton,
                  sendingInvite && styles.disabledButton,
                ]}
                onPress={handleSendInvite}
                disabled={sendingInvite}>
                {sendingInvite ? (
                  <ActivityIndicator size="small" color="#071014" />
                ) : (
                  <>
                    <Ionicons name="send-outline" size={16} color="#071014" />
                    <Text style={styles.sendButtonText}>Send Invitation</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Sent Invitations History */}
            <View style={[styles.sectionHeader, { marginTop: 22 }]}>
              <Text style={styles.sectionTitle}>SENT INVITATIONS</Text>
              <Text style={styles.count}>{sent.length}</Text>
            </View>

            {loadingSent ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color="#20D9F5" />
              </View>
            ) : sent.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyDescription}>
                  No invitations sent from this organisation yet.
                </Text>
              </View>
            ) : (
              sent.map((item) => {
                const statusInfo = STATUS_META[item.status] ?? STATUS_META.pending;
                const isPending = item.status === "pending";
                const isActing = actingId === item.id;

                return (
                  <View key={item.id} style={styles.sentCard}>
                    <View style={styles.sentInfo}>
                      <Text style={styles.sentEmail} numberOfLines={1}>
                        {item.invitedEmail}
                      </Text>
                      <Text style={styles.sentDate}>
                        Sent {new Date(item.createdAt).toLocaleDateString()}
                      </Text>
                    </View>

                    <View style={styles.sentRight}>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: statusInfo.bg },
                        ]}>
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: statusInfo.color },
                          ]}>
                          {statusInfo.label}
                        </Text>
                      </View>

                      {isPending && (
                        <TouchableOpacity
                          onPress={() => handleRevoke(item)}
                          disabled={isActing}
                          style={styles.revokeButton}>
                          <Ionicons
                            name="close-circle-outline"
                            size={18}
                            color="#FF647C"
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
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
    paddingHorizontal: 20,
    paddingTop: 58,
    paddingBottom: 42,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 24,
    paddingVertical: 4,
  },
  backText: {
    color: "#A0ADB7",
    fontSize: 13,
    marginLeft: 8,
    fontWeight: "600",
  },
  eyebrow: {
    color: "#20D9F5",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 8,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "700",
  },
  subtitle: {
    color: "#87939E",
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
    marginBottom: 26,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    color: "#9BA8B2",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.3,
  },
  count: {
    color: "#20D9F5",
    fontSize: 11,
    fontWeight: "700",
  },
  ownerBadge: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  loadingBox: {
    paddingVertical: 24,
    alignItems: "center",
  },
  emptyCard: {
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "#26323C",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    marginTop: 10,
  },
  emptyDescription: {
    color: "#87939E",
    fontSize: 12,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
  },
  errorText: {
    color: "#FF647C",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 10,
  },
  retryText: {
    color: "#20D9F5",
    fontWeight: "700",
    fontSize: 13,
  },
  inviteCard: {
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "rgba(32, 217, 245, 0.35)",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  inviteTop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  orgIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: "#102B33",
    justifyContent: "center",
    alignItems: "center",
  },
  inviteInfo: {
    flex: 1,
    marginLeft: 12,
  },
  orgName: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  metaText: {
    color: "#20D9F5",
    fontSize: 12,
    marginTop: 3,
  },
  orgDesc: {
    color: "#87939E",
    fontSize: 12,
    marginTop: 6,
    lineHeight: 17,
  },
  expiryText: {
    color: "#687580",
    fontSize: 11,
    marginTop: 12,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  declineButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  declineText: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "700",
  },
  acceptButton: {
    flex: 1.4,
    backgroundColor: "#20D9F5",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  acceptText: {
    color: "#071014",
    fontSize: 13,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.6,
  },
  ownerSection: {
    marginTop: 28,
  },
  formCard: {
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "#26323C",
    borderRadius: 14,
    padding: 16,
  },
  label: {
    color: "#9BA8B2",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  orgChipsRow: {
    gap: 8,
    paddingBottom: 14,
  },
  orgChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#26323C",
    backgroundColor: "#0B1017",
  },
  orgChipSelected: {
    borderColor: "#20D9F5",
    backgroundColor: "rgba(32, 217, 245, 0.12)",
  },
  orgChipText: {
    color: "#9BA8B2",
    fontSize: 12,
    fontWeight: "600",
  },
  orgChipTextSelected: {
    color: "#20D9F5",
    fontWeight: "700",
  },
  input: {
    backgroundColor: "#0B1017",
    borderWidth: 1,
    borderColor: "#26323C",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#FFFFFF",
    fontSize: 14,
    marginBottom: 14,
  },
  sendButton: {
    flexDirection: "row",
    backgroundColor: "#20D9F5",
    borderRadius: 10,
    paddingVertical: 13,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  sendButtonText: {
    color: "#071014",
    fontSize: 14,
    fontWeight: "800",
  },
  sentCard: {
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "#26323C",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sentInfo: {
    flex: 1,
    marginRight: 10,
  },
  sentEmail: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  sentDate: {
    color: "#687580",
    fontSize: 11,
    marginTop: 3,
  },
  sentRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  revokeButton: {
    padding: 4,
  },
});
