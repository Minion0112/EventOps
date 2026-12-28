import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@event-ops/config";
import { useOrganisation } from "../context/OrganisationContext";
import { resetTo } from "../lib/navigation";
import { deleteOrganisation, type Organisation } from "../lib/organisation";
import {
  acceptInvitation,
  declineInvitation,
  getMyInvitations,
  inviteMemberByEmail,
  type IncomingInvitation,
} from "../lib/invitation";

export default function OrganisationsScreen() {
  const router = useRouter();
  const handleDelete = (organisation: Organisation) => {
    Alert.alert(
      "Delete Organisation",
      `Are you sure you want to delete "${organisation.name}"? This action cannot be undone.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setSelectingId(organisation.id);

              await deleteOrganisation(organisation.id);

              await refreshOrganisations();

              Alert.alert(
                "Organisation deleted",
                `${organisation.name} has been deleted successfully.`,
              );
            } catch (error) {
              const message =
                error instanceof Error
                  ? error.message
                  : "Unable to delete organisation.";

              if (
                message.toLowerCase().includes("contains events") ||
                message.toLowerCase().includes("delete its events first")
              ) {
                Alert.alert(
                  "Cannot Delete Organisation",
                  "This organisation still contains events. Delete its events first before deleting the organisation.",
                );
              } else {
                Alert.alert("Deletion Failed", message);
              }
            } finally {
              setSelectingId(null);
            }
          },
        },
      ],
    );
  };
  const {
    organisations,
    activeOrganisation,
    loading,
    error,
    refreshOrganisations,
    selectOrganisation,
  } = useOrganisation();

  const [refreshing, setRefreshing] = React.useState(false);
  const [selectingId, setSelectingId] = React.useState<string | null>(null);
  const [invitations, setInvitations] = useState<IncomingInvitation[]>([]);
  const [invitationsLoading, setInvitationsLoading] = useState(true);
  const [actingInvitationId, setActingInvitationId] = useState<string | null>(
    null,
  );

  const [inviteModalOrg, setInviteModalOrg] = useState<Organisation | null>(
    null,
  );
  const [inviteEmail, setInviteEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);

  const loadInvitations = useCallback(async () => {
    try {
      setInvitationsLoading(true);
      const list = await getMyInvitations();
      setInvitations(list);
    } catch (err) {
      console.error("LOAD INVITATIONS ERROR:", err);
    } finally {
      setInvitationsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadInvitations();
    }, [loadInvitations]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshOrganisations(), loadInvitations()]);
    setRefreshing(false);
  }, [refreshOrganisations, loadInvitations]);

  const handleAcceptInvitation = async (invitation: IncomingInvitation) => {
    try {
      setActingInvitationId(invitation.id);
      const organisationId = await acceptInvitation(invitation.id);
      await refreshOrganisations();
      await selectOrganisation(organisationId);
      await loadInvitations();
      resetTo("/(tabs)");
    } catch (err) {
      Alert.alert(
        "Unable to Accept",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setActingInvitationId(null);
    }
  };

  const handleDeclineInvitation = (invitation: IncomingInvitation) => {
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
              setActingInvitationId(invitation.id);
              await declineInvitation(invitation.id);
              await loadInvitations();
            } catch (err) {
              Alert.alert(
                "Unable to Decline",
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setActingInvitationId(null);
            }
          },
        },
      ],
    );
  };

  const handleSendInvite = async () => {
    if (!inviteModalOrg) return;

    if (!inviteEmail.trim()) {
      Alert.alert("Email Required", "Enter the person's email address.");
      return;
    }

    try {
      setSendingInvite(true);
      await inviteMemberByEmail(inviteModalOrg.id, inviteEmail);
      const targetEmail = inviteEmail.trim().toLowerCase();
      setInviteEmail("");
      setInviteModalOrg(null);

      Alert.alert(
        "Invitation Sent",
        `Invited ${targetEmail} to ${inviteModalOrg.name}. It will appear in their Invitations section.`,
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

  const handleSelect = async (organisation: Organisation) => {
    try {
      setSelectingId(organisation.id);
      await selectOrganisation(organisation.id);
      resetTo("/(tabs)");
    } catch (err) {
      Alert.alert(
        "Unable to Open",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSelectingId(null);
    }
  };

  const renderOrganisation = ({ item }: { item: Organisation }) => {
    const isActive = activeOrganisation?.id === item.id;
    const isSelecting = selectingId === item.id;

    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => handleSelect(item)}
        disabled={!!selectingId}
        style={[styles.card, isActive && styles.activeCard]}>
        <View style={styles.cardTop}>
          <View style={styles.orgIcon}>
            <Ionicons name="business-outline" size={22} color="#20D9F5" />
          </View>

          <View style={styles.orgInfo}>
            <Text style={styles.orgName}>{item.name}</Text>
            <Text style={styles.orgDescription}>
              {item.description || "No description provided"}
            </Text>
          </View>

          {isSelecting ? (
            <ActivityIndicator color="#20D9F5" />
          ) : (
            <View style={styles.cardActions}>
              {item.role === "owner" && (
                <>
                  <TouchableOpacity
                    onPress={() => {
                      setInviteEmail("");
                      setInviteModalOrg(item);
                    }}
                    disabled={!!selectingId}
                    style={styles.inviteButton}>
                    <Ionicons
                      name="person-add-outline"
                      size={18}
                      color="#20D9F5"
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleDelete(item)}
                    disabled={!!selectingId}
                    style={styles.deleteButton}>
                    <Ionicons name="trash-outline" size={19} color="#FF647C" />
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity
                onPress={() => handleSelect(item)}
                disabled={!!selectingId}>
                <Ionicons
                  name={isActive ? "checkmark-circle" : "chevron-forward"}
                  size={23}
                  color={isActive ? "#20D9F5" : "#78838D"}
                />
              </TouchableOpacity>
            </View>
          )}
        </View>
        <View style={styles.cardBottom}>
          <Text style={styles.role}>{item.role.toUpperCase()}</Text>
          <Text style={styles.date}>
            Created {new Date(item.createdAt).toLocaleDateString()}
          </Text>
        </View>

        {isActive && (
          <Text style={styles.activeLabel}>CURRENT ORGANISATION</Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.eyebrow}>EVENT OPERATIONS</Text>
          <TouchableOpacity
            style={styles.invitationsLinkButton}
            onPress={() => router.push("/invitations")}>
            <Ionicons name="mail-outline" size={15} color="#20D9F5" />
            <Text style={styles.invitationsLinkText}>Invitations</Text>
            {invitations.length > 0 && (
              <View style={styles.inviteCountBadge}>
                <Text style={styles.inviteCountBadgeText}>
                  {invitations.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.title}>Your Organisations</Text>
        <Text style={styles.subtitle}>
          Select an organisation to access its operations workspace.
        </Text>
      </View>

      {loading && organisations.length === 0 ? (
        <ActivityIndicator size="large" color="#20D9F5" />
      ) : error ? (
        <View style={styles.emptyState}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={refreshOrganisations}>
            <Text style={styles.createText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={organisations}
          keyExtractor={(item) => item.id}
          renderItem={renderOrganisation}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#20D9F5"
            />
          }
          ListHeaderComponent={
            <View>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>INVITATIONS</Text>
                <TouchableOpacity onPress={() => router.push("/invitations")}>
                  <Text style={styles.viewAllText}>
                    {invitations.length > 0
                      ? `${invitations.length} PENDING · MANAGE`
                      : "OPEN PAGE"}
                  </Text>
                </TouchableOpacity>
              </View>

              {invitationsLoading && invitations.length === 0 ? (
                <View style={styles.inviteEmptyCard}>
                  <ActivityIndicator size="small" color="#20D9F5" />
                </View>
              ) : invitations.length === 0 ? (
                <TouchableOpacity
                  style={styles.inviteEmptyCard}
                  onPress={() => router.push("/invitations")}>
                  <Ionicons
                    name="mail-open-outline"
                    size={18}
                    color="#687580"
                  />
                  <Text style={styles.inviteEmptyText}>
                    No pending invitations for your email
                  </Text>
                </TouchableOpacity>
              ) : (
                invitations.map((inv) => {
                  const isActing = actingInvitationId === inv.id;

                  return (
                    <View key={inv.id} style={styles.invitationCard}>
                      <View style={styles.invitationHeaderRow}>
                        <View style={styles.invitationIcon}>
                          <Ionicons
                            name="mail-unread-outline"
                            size={18}
                            color="#20D9F5"
                          />
                        </View>
                        <View style={styles.orgInfo}>
                          <Text style={styles.invitationOrgName}>
                            {inv.organisationName}
                          </Text>
                          <Text style={styles.invitationMeta}>
                            Invited by{" "}
                            {inv.invitedByName ||
                              inv.invitedByEmail ||
                              "Organisation Owner"}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.invitationActions}>
                        <TouchableOpacity
                          style={styles.declineInviteButton}
                          onPress={() => handleDeclineInvitation(inv)}
                          disabled={isActing}>
                          <Text style={styles.declineInviteText}>Decline</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.acceptInviteButton}
                          onPress={() => handleAcceptInvitation(inv)}
                          disabled={isActing}>
                          {isActing ? (
                            <ActivityIndicator size="small" color="#071014" />
                          ) : (
                            <Text style={styles.acceptInviteText}>Accept</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}

              <View style={[styles.sectionHeader, { marginTop: 18 }]}>
                <Text style={styles.sectionTitle}>YOUR WORKSPACES</Text>
                <Text style={styles.count}>{organisations.length} TOTAL</Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="business-outline" size={42} color="#687580" />
              <Text style={styles.emptyTitle}>No organisations yet</Text>
              <Text style={styles.emptyDescription}>
                Accept an invitation above or create your first organisation to
                start managing events.
              </Text>
            </View>
          }
        />
      )}

      <TouchableOpacity
        style={styles.createButton}
        onPress={() => router.push("/create-organisation")}>
        <Ionicons name="add" size={22} color="#071014" />
        <Text style={styles.createButtonText}>Create Organisation</Text>
      </TouchableOpacity>

      <Modal
        visible={!!inviteModalOrg}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteModalOrg(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>INVITE MEMBER</Text>
            <Text style={styles.modalTitle}>
              {inviteModalOrg?.name || "Organisation"}
            </Text>
            <Text style={styles.modalSubtitle}>
              Enter the email address of the person you want to invite. The
              invitation will appear in their Invitations section.
            </Text>

            <Text style={styles.modalLabel}>EMAIL ADDRESS *</Text>
            <TextInput
              value={inviteEmail}
              onChangeText={setInviteEmail}
              placeholder="teammate@example.com"
              placeholderTextColor="#687580"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.modalInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setInviteModalOrg(null)}
                disabled={sendingInvite}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSendButton}
                onPress={handleSendInvite}
                disabled={sendingInvite}>
                {sendingInvite ? (
                  <ActivityIndicator size="small" color="#071014" />
                ) : (
                  <Text style={styles.modalSendText}>Send Invite</Text>
                )}
              </TouchableOpacity>
            </View>

            {inviteModalOrg && (
              <TouchableOpacity
                style={styles.modalManageLink}
                onPress={() => {
                  const orgId = inviteModalOrg.id;
                  setInviteModalOrg(null);
                  router.push({
                    pathname: "/invitations",
                    params: { organisationId: orgId },
                  });
                }}>
                <Text style={styles.modalManageText}>
                  View sent invitations →
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  inviteButton: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: "rgba(32, 217, 245, 0.12)",
  },

  deleteButton: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: "rgba(255, 100, 124, 0.10)",
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  invitationsLinkButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(32, 217, 245, 0.35)",
    backgroundColor: "rgba(32, 217, 245, 0.10)",
  },
  invitationsLinkText: {
    color: "#20D9F5",
    fontSize: 12,
    fontWeight: "700",
  },
  inviteCountBadge: {
    backgroundColor: "#20D9F5",
    borderRadius: 999,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  inviteCountBadgeText: {
    color: "#071014",
    fontSize: 10,
    fontWeight: "800",
  },
  viewAllText: {
    color: "#20D9F5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  inviteEmptyCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "#26323C",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  inviteEmptyText: {
    color: "#87939E",
    fontSize: 12,
  },
  invitationCard: {
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "rgba(32, 217, 245, 0.35)",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  invitationHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  invitationIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#102B33",
    justifyContent: "center",
    alignItems: "center",
  },
  invitationOrgName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  invitationMeta: {
    color: "#20D9F5",
    fontSize: 12,
    marginTop: 2,
  },
  invitationActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  declineInviteButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  declineInviteText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
  },
  acceptInviteButton: {
    flex: 1.4,
    backgroundColor: "#20D9F5",
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  acceptInviteText: {
    color: "#071014",
    fontSize: 12,
    fontWeight: "800",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(3, 6, 12, 0.78)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#111820",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#26323C",
    padding: 20,
  },
  modalEyebrow: {
    color: "#20D9F5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
    marginBottom: 6,
  },
  modalTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
  },
  modalSubtitle: {
    color: "#87939E",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 16,
  },
  modalLabel: {
    color: "#9BA8B2",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: "#0B1017",
    borderWidth: 1,
    borderColor: "#26323C",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#FFFFFF",
    fontSize: 14,
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
  },
  modalCancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  modalCancelText: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "700",
  },
  modalSendButton: {
    flex: 1.4,
    backgroundColor: "#20D9F5",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  modalSendText: {
    color: "#071014",
    fontSize: 13,
    fontWeight: "800",
  },
  modalManageLink: {
    marginTop: 14,
    alignItems: "center",
  },
  modalManageText: {
    color: "#20D9F5",
    fontSize: 12,
    fontWeight: "700",
  },
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
    paddingHorizontal: 20,
    paddingTop: 65,
  },
  header: {
    marginBottom: 35,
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
    fontSize: 28,
    fontWeight: "700",
  },
  subtitle: {
    color: "#87939E",
    fontSize: 14,
    marginTop: 9,
    lineHeight: 21,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  sectionTitle: {
    color: "#9BA8B2",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.3,
  },
  count: {
    color: "#20D9F5",
    fontSize: 10,
    fontWeight: "700",
  },
  list: {
    paddingBottom: 20,
    flexGrow: 1,
  },
  card: {
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: "#26323C",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  activeCard: {
    borderColor: "#20D9F5",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  orgIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: "#102B33",
    justifyContent: "center",
    alignItems: "center",
  },
  orgInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  orgName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  orgDescription: {
    color: "#87939E",
    fontSize: 12,
    marginTop: 5,
  },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 17,
  },
  role: {
    color: "#20D9F5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  date: {
    color: "#687580",
    fontSize: 10,
  },
  activeLabel: {
    color: "#20D9F5",
    fontSize: 9,
    fontWeight: "700",
    marginTop: 12,
    letterSpacing: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 15,
  },
  emptyDescription: {
    color: "#87939E",
    textAlign: "center",
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },
  errorText: {
    color: "#FF647C",
    textAlign: "center",
    marginBottom: 15,
  },
  createText: {
    color: "#20D9F5",
    fontWeight: "700",
  },
  createButton: {
    flexDirection: "row",
    backgroundColor: "#20D9F5",
    borderRadius: 12,
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 25,
  },
  createButtonText: {
    color: "#071014",
    fontWeight: "800",
    fontSize: 14,
    marginLeft: 8,
  },
});
