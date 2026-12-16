import React, { useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@event-ops/config";
import { useOrganisation } from "../context/OrganisationContext";
import { deleteOrganisation, type Organisation } from "../lib/organisation";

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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshOrganisations();
    setRefreshing(false);
  }, [refreshOrganisations]);

  const handleSelect = async (organisation: Organisation) => {
    try {
      setSelectingId(organisation.id);
      await selectOrganisation(organisation.id);
      router.replace("/(tabs)");
    } catch (err) {
      console.error("ORGANISATION SELECTION ERROR:", err);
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
                <TouchableOpacity
                  onPress={() => handleDelete(item)}
                  disabled={!!selectingId}
                  style={styles.deleteButton}>
                  <Ionicons name="trash-outline" size={19} color="#FF647C" />
                </TouchableOpacity>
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
        <Text style={styles.eyebrow}>EVENT OPERATIONS</Text>
        <Text style={styles.title}>Your Organisations</Text>
        <Text style={styles.subtitle}>
          Select an organisation to access its operations workspace.
        </Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>YOUR WORKSPACES</Text>
        <Text style={styles.count}>{organisations.length} TOTAL</Text>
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
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="business-outline" size={42} color="#687580" />
              <Text style={styles.emptyTitle}>No organisations yet</Text>
              <Text style={styles.emptyDescription}>
                Create your first organisation to start managing events.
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
    </View>
  );
}

const styles = StyleSheet.create({
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },

  deleteButton: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: "rgba(255, 100, 124, 0.10)",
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
