import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { ListScreen } from "../../components/ListScreen";
import { useOrganisation } from "../../context/OrganisationContext";
import {
  deleteAnnouncement,
  getAnnouncements,
  markAnnouncementRead,
  type Announcement,
} from "../../lib/announcement";
import { showError } from "../../lib/errors";
import { formatDateTime } from "../../lib/eventDate";
import { getMemberName, getMembers } from "../../lib/member";
import { canManageSomething, getMyScope } from "../../lib/scope";
import { useLiveData } from "../../lib/useLiveData";

export default function UpdatesScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();
  const isAdmin =
    activeOrganisation?.role === "owner" ||
    activeOrganisation?.role === "admin";
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeOrganisation) return null;

    const [announcements, members, scope] = await Promise.all([
      getAnnouncements(activeOrganisation.id),
      getMembers(activeOrganisation.id),
      getMyScope(activeOrganisation),
    ]);

    return {
      announcements,
      names: new Map(
        members.map((member) => [member.userId, getMemberName(member)]),
      ),
      canPost: canManageSomething(scope),
    };
  }, [activeOrganisation]);

  const { data, error, refreshing, refresh, reload } = useLiveData(
    "announcements",
    activeOrganisation?.id,
    load,
  );

  const markRead = useCallback(
    async (announcement: Announcement) => {
      if (!announcement.isUnread) return;

      try {
        await markAnnouncementRead(announcement.id);
        await reload();
      } catch (err) {
        // It stays marked as new, and opening it again retries.
        console.warn("Marking announcement read failed:", err);
      }
    },
    [reload],
  );

  // Open the announcement from a tapped notification, once it has loaded.
  const { announcementId } = useLocalSearchParams<{ announcementId?: string }>();
  const openedFromTap = useRef<string | null>(null);

  useEffect(() => {
    if (!announcementId || openedFromTap.current === announcementId) return;

    const announcement = data?.announcements.find(
      (item) => item.id === announcementId,
    );
    if (!announcement) return;

    openedFromTap.current = announcementId;
    setOpenId(announcementId);
    void markRead(announcement);
  }, [announcementId, data, markRead]);

  const handleOpen = (announcement: Announcement) => {
    setOpenId(openId === announcement.id ? null : announcement.id);
    void markRead(announcement);
  };

  const handleDelete = (announcement: Announcement) => {
    Alert.alert("Delete this announcement?", "It disappears for everyone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteAnnouncement(announcement.id);
          } catch (err) {
            showError("Not deleted", err);
          }
          await reload();
        },
      },
    ]);
  };

  const describeReaders = (announcement: Announcement) => {
    const names = announcement.readerIds
      .filter((id) => id !== announcement.authorId)
      .map((id) => data?.names.get(id))
      .filter(Boolean);

    return names.length > 0
      ? `Seen by ${names.length}: ${names.join(", ")}`
      : "Nobody has opened this yet.";
  };

  return (
    <ListScreen
      title="Updates"
      subtitle={activeOrganisation?.name}
      sections={
        data
          ? [
              {
                title: "NEW",
                data: data.announcements.filter((item) => item.isUnread),
              },
              {
                title: "EARLIER",
                data: data.announcements.filter((item) => !item.isUnread),
              },
            ]
          : undefined
      }
      emptyText="No announcements yet."
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
      action={
        data?.canPost
          ? {
              label: "+ New announcement",
              onPress: () => router.push("/new-announcement"),
            }
          : undefined
      }
      renderItem={(item) => {
        const isOpen = openId === item.id;
        const canDelete = item.isMine || isAdmin;

        return (
          <TouchableOpacity
            style={[
              styles.card,
              item.isUnread && styles.unread,
              item.priority === "urgent" && styles.urgentCard,
            ]}
            onPress={() => handleOpen(item)}>
            {item.priority === "urgent" && (
              <Text style={styles.urgent}>URGENT</Text>
            )}
            <Text style={styles.title}>{item.title}</Text>
            {item.body !== "" && (
              <Text style={styles.body} numberOfLines={isOpen ? undefined : 2}>
                {item.body}
              </Text>
            )}
            <Text style={styles.meta}>
              {item.isMine
                ? "You"
                : ((item.authorId && data?.names.get(item.authorId)) ??
                  "Former member")}
              {` → ${item.audience} · ${formatDateTime(item.createdAt)}`}
            </Text>

            {isOpen && canDelete && (
              <View style={styles.footer}>
                <Text style={styles.readers}>{describeReaders(item)}</Text>
                <TouchableOpacity onPress={() => handleDelete(item)}>
                  <Text style={styles.urgent}>DELETE</Text>
                </TouchableOpacity>
              </View>
            )}
          </TouchableOpacity>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing[4],
    gap: spacing[2],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  unread: { borderColor: colors.accent.cyan },
  urgentCard: { borderColor: colors.accent.rose },
  urgent: { color: colors.accent.rose, fontSize: 10, fontWeight: "800" },
  title: { color: colors.text.primary, fontWeight: "700" },
  body: { color: colors.text.secondary, fontSize: typography.fontSize.sm },
  meta: { color: colors.text.muted, fontSize: typography.fontSize.xs },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingTop: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  readers: {
    flex: 1,
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
  },
});
