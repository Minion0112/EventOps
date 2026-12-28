import React, { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useOrganisation } from "../../context/OrganisationContext";
import { getErrorMessage } from "../../lib/errors";
import { leaveChannel, useVoiceSession } from "../../lib/livekit";
import { supabase } from "../../lib/supabase";

type VoiceChannel = {
  id: string;
  organisation_id: string;
  name: string;
  channel_type: "department" | "custom";
  description: string | null;
  is_active: boolean;
};

export default function WalkieTalkieScreen() {
  const { activeOrganisation, loading: organisationLoading } =
    useOrganisation();
  const organisationId = activeOrganisation?.id;
  const voice = useVoiceSession();

  const [channels, setChannels] = useState<VoiceChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [canManageChannels, setCanManageChannels] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [channelName, setChannelName] = useState("");
  const [channelDescription, setChannelDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const loadChannels = useCallback(async () => {
    if (!organisationId) {
      setChannels([]);
      return;
    }

    setError(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Unable to identify your account.");
      }

      const [channelResult, membershipResult] = await Promise.all([
        supabase
          .from("voice_channels")
          .select(
            "id, organisation_id, name, channel_type, description, is_active",
          )
          .eq("organisation_id", organisationId)
          .eq("is_active", true)
          .order("channel_type")
          .order("name"),

        supabase
          .from("organisation_members")
          .select("role")
          .eq("organisation_id", organisationId)
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

      if (channelResult.error) {
        throw channelResult.error;
      }

      if (membershipResult.error) {
        throw membershipResult.error;
      }

      setChannels(channelResult.data ?? []);

      const role = membershipResult.data?.role;
      setCanManageChannels(role === "owner" || role === "admin");
    } catch (err) {
      setError(await getErrorMessage(err, "Unable to load voice channels."));
    }
  }, [organisationId]);

  // Show the full-screen loader only for a new organisation...
  useEffect(() => {
    setChannels([]);
    setLoading(true);
  }, [organisationId]);

  // ...and quietly pick up channels created elsewhere on every visit.
  useFocusEffect(
    useCallback(() => {
      if (organisationLoading) return;

      loadChannels().finally(() => setLoading(false));
    }, [organisationLoading, loadChannels]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadChannels();
    setRefreshing(false);
  };

  const handleCreateChannel = async () => {
    const name = channelName.trim();
    const description = channelDescription.trim();

    if (!name) {
      Alert.alert("Channel name required", "Enter a name for your channel.");
      return;
    }

    if (name.length > 60) {
      Alert.alert(
        "Channel name too long",
        "Channel names can contain up to 60 characters.",
      );
      return;
    }

    if (!activeOrganisation) return;

    setCreating(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Unable to identify your account.");
      }

      const { error: insertError } = await supabase
        .from("voice_channels")
        .insert({
          organisation_id: activeOrganisation.id,
          name,
          channel_type: "custom",
          description: description || null,
          created_by: user.id,
        });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            "A channel with this name already exists in this organisation.",
          );
        }

        if (insertError.code === "42501") {
          throw new Error("You do not have permission to create channels.");
        }

        throw insertError;
      }

      setChannelName("");
      setChannelDescription("");
      setModalVisible(false);

      await loadChannels();

      Alert.alert("Channel created", `${name} is ready.`);
    } catch (err) {
      Alert.alert(
        "Creation failed",
        await getErrorMessage(err, "Unable to create channel."),
      );
    } finally {
      setCreating(false);
    }
  };

  const openChannel = (channel: { id: string; name: string; type: string }) =>
    router.push({
      pathname: "/voice-session",
      params: {
        channelId: channel.id,
        channelName: channel.name,
        channelType: channel.type,
      },
    });

  const activeChannel =
    voice.connectionState === "failed" ? null : voice.channel;

  const departmentChannels = channels.filter(
    (channel) => channel.channel_type === "department",
  );

  const customChannels = channels.filter(
    (channel) => channel.channel_type === "custom",
  );

  if (organisationLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#22C5A5" />
        <Text style={styles.muted}>Loading voice channels...</Text>
      </View>
    );
  }

  if (!activeOrganisation) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>No organisation selected</Text>
        <Text style={styles.muted}>
          Select an organisation to access its voice channels.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#22C5A5"
          />
        }>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>COMMUNICATIONS</Text>
            <Text style={styles.title}>Walkie-Talkie</Text>
            <Text style={styles.muted}>{activeOrganisation.name}</Text>
          </View>

          <View style={styles.connectionBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.connectionText}>CHANNELS READY</Text>
          </View>
        </View>

        {activeChannel && (
          <View style={styles.activeCard}>
            <Pressable
              style={styles.channelInfo}
              onPress={() => openChannel(activeChannel)}>
              <Text style={styles.connectionText}>
                {voice.connectionState === "connected"
                  ? "LISTENING NOW"
                  : "CONNECTING..."}
              </Text>
              <Text style={styles.activeName}>{activeChannel.name}</Text>
            </Pressable>
            <Pressable
              style={styles.leaveButton}
              onPress={() => void leaveChannel()}>
              <Text style={styles.leaveText}>LEAVE</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Organisation-wide communication</Text>
          <Text style={styles.infoDescription}>
            Access shared department and custom channels across all events
            managed by this organisation.
          </Text>
        </View>

        {error && (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={handleRefresh}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>DEPARTMENTS</Text>
          <Text style={styles.count}>{departmentChannels.length}</Text>
        </View>

        {departmentChannels.length === 0 ? (
          <Text style={styles.emptyText}>
            No department channels available.
          </Text>
        ) : (
          departmentChannels.map((channel) => (
            <ChannelCard
              key={channel.id}
              channel={channel}
              isActive={activeChannel?.id === channel.id}
              onPress={() =>
                openChannel({ ...channel, type: channel.channel_type })
              }
            />
          ))
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>CUSTOM CHANNELS</Text>
          <Text style={styles.count}>{customChannels.length}</Text>
        </View>

        {customChannels.length === 0 ? (
          <Text style={styles.emptyText}>
            No custom channels have been created yet.
          </Text>
        ) : (
          customChannels.map((channel) => (
            <ChannelCard
              key={channel.id}
              channel={channel}
              isActive={activeChannel?.id === channel.id}
              onPress={() =>
                openChannel({ ...channel, type: channel.channel_type })
              }
            />
          ))
        )}

        {canManageChannels && (
          <Pressable
            style={styles.createButton}
            onPress={() => setModalVisible(true)}>
            <Text style={styles.createButtonText}>+ Create custom channel</Text>
          </Pressable>
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Create custom channel</Text>
            <Text style={styles.muted}>
              This channel will be available across your organisation.
            </Text>

            <Text style={styles.inputLabel}>CHANNEL NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Stage Coordination"
              placeholderTextColor="#737B89"
              value={channelName}
              onChangeText={setChannelName}
              maxLength={60}
            />

            <Text style={styles.inputLabel}>DESCRIPTION (OPTIONAL)</Text>
            <TextInput
              style={[styles.input, styles.descriptionInput]}
              placeholder="What is this channel for?"
              placeholderTextColor="#737B89"
              value={channelDescription}
              onChangeText={setChannelDescription}
              multiline
            />

            <Pressable
              style={[styles.createButton, creating && styles.disabledButton]}
              onPress={handleCreateChannel}
              disabled={creating}>
              {creating ? (
                <ActivityIndicator color="#071411" />
              ) : (
                <Text style={styles.createButtonText}>Create channel</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setModalVisible(false)}
              disabled={creating}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ChannelCard({
  channel,
  isActive,
  onPress,
}: {
  channel: VoiceChannel;
  isActive: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.channelCard} onPress={onPress}>
      <View style={styles.channelIcon}>
        <Text style={styles.radioIcon}>◉</Text>
      </View>

      <View style={styles.channelInfo}>
        <Text style={styles.channelName}>{channel.name}</Text>
        <Text style={styles.channelDescription}>
          {channel.description ||
            (channel.channel_type === "department"
              ? "Department communication"
              : "Custom communication channel")}
        </Text>
      </View>

      <View style={styles.channelStatus}>
        <Text style={styles.channelStatusText}>{isActive ? "OPEN →" : "JOIN →"}</Text>
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  activeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#142820",
    borderWidth: 1,
    borderColor: "#22C5A5",
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  activeName: {
    color: "#F4F7FA",
    fontSize: 15,
    fontWeight: "700",
    marginTop: 5,
  },
  leaveButton: {
    padding: 10,
  },
  leaveText: {
    color: "#FF9B9B",
    fontSize: 11,
    fontWeight: "800",
  },
  container: {
    flex: 1,
    backgroundColor: "#0B1017",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    backgroundColor: "#0B1017",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  eyebrow: {
    color: "#22C5A5",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 8,
  },
  title: {
    color: "#F4F7FA",
    fontSize: 25,
    fontWeight: "800",
  },
  muted: {
    color: "#8994A3",
    fontSize: 13,
    marginTop: 6,
  },
  connectionBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#142820",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  connectionText: {
    color: "#63D8B6",
    fontSize: 9,
    fontWeight: "800",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#22C5A5",
  },
  infoCard: {
    backgroundColor: "#151E29",
    borderWidth: 1,
    borderColor: "#263342",
    borderRadius: 14,
    padding: 16,
    marginBottom: 28,
  },
  infoTitle: {
    color: "#F4F7FA",
    fontSize: 15,
    fontWeight: "700",
  },
  infoDescription: {
    color: "#8994A3",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 13,
    marginTop: 8,
  },
  sectionTitle: {
    color: "#9AA7B6",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  count: {
    color: "#22C5A5",
    fontSize: 11,
    fontWeight: "700",
  },
  channelCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#151E29",
    borderWidth: 1,
    borderColor: "#263342",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  channelIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#19332F",
    justifyContent: "center",
    alignItems: "center",
  },
  radioIcon: {
    color: "#22C5A5",
    fontSize: 23,
  },
  channelInfo: {
    flex: 1,
    marginLeft: 12,
  },
  channelName: {
    color: "#F4F7FA",
    fontSize: 14,
    fontWeight: "700",
  },
  channelDescription: {
    color: "#8994A3",
    fontSize: 11,
    marginTop: 5,
  },
  channelStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  channelStatusText: {
    color: "#63D8B6",
    fontSize: 9,
    fontWeight: "700",
  },
  emptyText: {
    color: "#737F8F",
    fontSize: 12,
    marginBottom: 24,
  },
  createButton: {
    backgroundColor: "#22C5A5",
    borderRadius: 12,
    padding: 15,
    alignItems: "center",
    marginTop: 20,
  },
  createButtonText: {
    color: "#071411",
    fontSize: 13,
    fontWeight: "800",
  },
  errorCard: {
    backgroundColor: "#321C22",
    borderRadius: 10,
    padding: 14,
    marginBottom: 20,
  },
  errorText: {
    color: "#FF9B9B",
    fontSize: 12,
  },
  retryText: {
    color: "#FFB2B2",
    fontWeight: "700",
    marginTop: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "center",
    padding: 20,
  },
  modal: {
    backgroundColor: "#151E29",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#344252",
    padding: 20,
  },
  modalTitle: {
    color: "#F4F7FA",
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 4,
  },
  inputLabel: {
    color: "#9AA7B6",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 22,
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#0B1017",
    borderWidth: 1,
    borderColor: "#344252",
    borderRadius: 10,
    color: "#F4F7FA",
    padding: 13,
    fontSize: 13,
  },
  descriptionInput: {
    minHeight: 85,
    textAlignVertical: "top",
  },
  disabledButton: {
    opacity: 0.6,
  },
  cancelButton: {
    padding: 13,
    alignItems: "center",
    marginTop: 5,
  },
  cancelText: {
    color: "#AAB4C0",
    fontSize: 13,
    fontWeight: "600",
  },
});
