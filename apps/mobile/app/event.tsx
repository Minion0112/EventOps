import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";

import { useOrganisation } from "../context/OrganisationContext";
import { Event, EventStatus, getOrganisationEvents } from "../lib/event";

type EventTab = "active" | "history";

const STATUS_LABELS: Record<EventStatus, string> = {
  draft: "DRAFT",
  upcoming: "UPCOMING",
  live: "LIVE",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
};

const STATUS_COLORS: Record<EventStatus, string> = {
  draft: "#94A3B8",
  upcoming: "#38BDF8",
  live: "#34D399",
  completed: "#A78BFA",
  cancelled: "#FB7185",
};

function formatEventDate(date: string | null): string {
  if (!date) return "Date not set";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function EventsScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();

  const [events, setEvents] = useState<Event[]>([]);
  const [activeTab, setActiveTab] = useState<EventTab>("active");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    if (!activeOrganisation) {
      setEvents([]);
      setLoading(false);
      return;
    }

    try {
      setError(null);

      const result = await getOrganisationEvents(activeOrganisation.id);

      setEvents(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load events.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeOrganisation]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadEvents();
    }, [loadEvents]),
  );

  const activeEvents = events.filter((event) =>
    ["draft", "upcoming", "live"].includes(event.status),
  );

  const historyEvents = events.filter((event) =>
    ["completed", "cancelled"].includes(event.status),
  );

  const displayedEvents = activeTab === "active" ? activeEvents : historyEvents;

  const renderEvent = ({ item }: { item: Event }) => (
    <Pressable
      style={styles.eventCard}
      onPress={() =>
        router.push({
          pathname: "/event-details",
          params: { eventId: item.id },
        })
      }>
      <View style={styles.eventTopRow}>
        <Text style={styles.eventName}>{item.name}</Text>

        <View
          style={[
            styles.statusBadge,
            { borderColor: STATUS_COLORS[item.status] },
          ]}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: STATUS_COLORS[item.status] },
            ]}
          />
          <Text
            style={[styles.statusText, { color: STATUS_COLORS[item.status] }]}>
            {STATUS_LABELS[item.status]}
          </Text>
        </View>
      </View>

      <Text style={styles.eventVenue}>
        {item.venue || "Venue not specified"}
      </Text>

      <View style={styles.dateRow}>
        <Text style={styles.dateLabel}>START</Text>
        <Text style={styles.dateValue}>{formatEventDate(item.startDate)}</Text>
      </View>

      {item.endDate && (
        <View style={styles.dateRow}>
          <Text style={styles.dateLabel}>END</Text>
          <Text style={styles.dateValue}>{formatEventDate(item.endDate)}</Text>
        </View>
      )}
    </Pressable>
  );

  if (!activeOrganisation) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyTitle}>No organisation selected</Text>
        <Text style={styles.emptyDescription}>
          Select an organisation to view its events.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>EVENT OPERATIONS</Text>
        <Text style={styles.title}>Events</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>← Back to Overview</Text>
        </Pressable>
        <Text style={styles.subtitle}>{activeOrganisation.name}</Text>
      </View>

      <View style={styles.actionRow}>
        <View style={styles.tabContainer}>
          <Pressable
            style={[styles.tab, activeTab === "active" && styles.activeTab]}
            onPress={() => setActiveTab("active")}>
            <Text
              style={[
                styles.tabText,
                activeTab === "active" && styles.activeTabText,
              ]}>
              Active ({activeEvents.length})
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tab, activeTab === "history" && styles.activeTab]}
            onPress={() => setActiveTab("history")}>
            <Text
              style={[
                styles.tabText,
                activeTab === "history" && styles.activeTabText,
              ]}>
              History ({historyEvents.length})
            </Text>
          </Pressable>
        </View>
        {(activeOrganisation?.role === "owner" ||
          activeOrganisation?.role === "admin") && (
          <Pressable
            style={styles.createButton}
            onPress={() => router.push("/create-event")}>
            <Text style={styles.createButtonText}>+ Create</Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator color="#38BDF8" size="large" />
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={loadEvents}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={displayedEvents}
          keyExtractor={(item) => item.id}
          renderItem={renderEvent}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadEvents();
              }}
              tintColor="#38BDF8"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>
                {activeTab === "active"
                  ? "No active events"
                  : "No event history"}
              </Text>
              <Text style={styles.emptyDescription}>
                {activeTab === "active"
                  ? "Create an event to get your operations started."
                  : "Completed and cancelled events will appear here."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignSelf: "flex-start",
    marginTop: 8,
    marginBottom: 12,
    paddingVertical: 6,
  },

  backButtonText: {
    color: "#38BDF8",
    fontSize: 13,
    fontWeight: "600",
  },
  container: {
    flex: 1,
    backgroundColor: "#0B1120",
    paddingTop: 60,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 24,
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
    fontSize: 14,
    marginTop: 6,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 18,
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#172033",
    borderRadius: 10,
    padding: 4,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 7,
  },
  activeTab: {
    backgroundColor: "#26364D",
  },
  tabText: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
  },
  activeTabText: {
    color: "#F8FAFC",
  },
  createButton: {
    backgroundColor: "#38BDF8",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  createButtonText: {
    color: "#0B1120",
    fontSize: 13,
    fontWeight: "800",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    flexGrow: 1,
  },
  eventCard: {
    backgroundColor: "#151F30",
    borderWidth: 1,
    borderColor: "#263449",
    borderRadius: 13,
    padding: 16,
    marginBottom: 12,
  },
  eventTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  eventName: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 9,
    fontWeight: "800",
  },
  eventVenue: {
    color: "#94A3B8",
    fontSize: 13,
    marginTop: 10,
    marginBottom: 15,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
  },
  dateLabel: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "700",
    width: 55,
  },
  dateValue: {
    color: "#CBD5E1",
    fontSize: 12,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyDescription: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  errorText: {
    color: "#FB7185",
    textAlign: "center",
    marginBottom: 12,
  },
  retryText: {
    color: "#38BDF8",
    fontWeight: "700",
  },
});
