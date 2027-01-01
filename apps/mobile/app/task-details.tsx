import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { CompleteTaskForm } from "../components/CompleteTaskForm";
import { ChipPicker, Field, Page, SubmitButton } from "../components/Form";
import { TaskPhoto } from "../components/TaskPhoto";
import { useOrganisation } from "../context/OrganisationContext";
import { showError } from "../lib/errors";
import { formatDateTime } from "../lib/eventDate";
import { getMemberName, getMembers } from "../lib/member";
import type { PickedPhoto } from "../lib/photo";
import { canManage, getMyScope } from "../lib/scope";
import { getMyId } from "../lib/supabase";
import {
  completeTask,
  deleteTask,
  getTask,
  isOverdue,
  setTaskStatus,
  TASK_STATUS_LABELS,
  type TaskStatus,
} from "../lib/task";
import { useLiveData } from "../lib/useLiveData";

/** Done is left out: completing and reopening have their own buttons. */
type OpenStatus = Exclude<TaskStatus, "done">;

const OPEN_STATUSES: OpenStatus[] = ["todo", "in_progress", "blocked"];
const STATUS_OPTIONS = OPEN_STATUSES.map((value) => ({
  value,
  label: TASK_STATUS_LABELS[value],
}));

export default function TaskDetailsScreen() {
  const router = useRouter();
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const { activeOrganisation } = useOrganisation();
  const [saving, setSaving] = useState(false);
  // Set while writing what is blocking the task, before it is saved.
  const [blockedReason, setBlockedReason] = useState<string | null>(null);

  const [completing, setCompleting] = useState(false);

  const load = useCallback(async () => {
    if (!activeOrganisation) return null;

    const [task, members, scope, myId] = await Promise.all([
      getTask(taskId),
      getMembers(activeOrganisation.id),
      getMyScope(activeOrganisation),
      getMyId(),
    ]);
    const nameOf = (userId: string | null) => {
      const member = members.find((person) => person.userId === userId);
      return member ? getMemberName(member) : null;
    };

    return {
      task,
      assigneeName: nameOf(task.assigneeId) ?? "Unassigned",
      assignedByName: nameOf(task.assignedById),
      completedByName: nameOf(task.completedById),
      canEdit: canManage(scope, task),
      isMine: task.assigneeId === myId,
    };
  }, [activeOrganisation, taskId]);

  const { data, error, reload } = useLiveData(
    "tasks",
    activeOrganisation?.id,
    load,
  );

  const saveStatus = async (status: OpenStatus, reason?: string) => {
    try {
      setSaving(true);
      await setTaskStatus(taskId, status, reason);
      setBlockedReason(null);
      await reload();
    } catch (err) {
      showError("Status not changed", err);
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (photo: PickedPhoto | null) => {
    if (!activeOrganisation) return;

    try {
      setSaving(true);
      await completeTask(activeOrganisation.id, taskId, photo);
      setCompleting(false);
      await reload();
    } catch (err) {
      showError("Task not completed", err);
    } finally {
      setSaving(false);
    }
  };

  const handleReopen = () => {
    Alert.alert(
      "Reopen this task?",
      "Its completion time and photo will be removed.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Reopen", onPress: () => saveStatus("todo") },
      ],
    );
  };

  const handleStatus = (status: OpenStatus) => {
    if (saving) return;
    setCompleting(false);

    if (status === "blocked") {
      setBlockedReason(data?.task.blockedReason ?? "");
    } else if (status === data?.task.status) {
      setBlockedReason(null);
    } else {
      saveStatus(status);
    }
  };

  const handleDelete = () => {
    Alert.alert("Delete this task?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            setSaving(true);
            await deleteTask(taskId);
            router.back();
          } catch (err) {
            showError("Not deleted", err);
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  if (!data) {
    return (
      <Page eyebrow="TASK" title={error ? "Unable to open" : ""}>
        {error ? (
          <>
            <Text style={styles.error}>{error}</Text>
            <TouchableOpacity onPress={reload}>
              <Text style={styles.link}>Try again</Text>
            </TouchableOpacity>
          </>
        ) : (
          <ActivityIndicator color={colors.accent.cyan} />
        )}
      </Page>
    );
  }

  const {
    task,
    assigneeName,
    assignedByName,
    completedByName,
    canEdit,
    isMine,
  } = data;
  const canUpdate = canEdit || isMine;
  const isDone = task.status === "done";
  const details: [string, string][] = [
    ["Assigned to", isMine ? `${assigneeName} (you)` : assigneeName],
    ...(task.assigneeId && assignedByName
      ? [["Assigned by", assignedByName] as [string, string]]
      : []),
    ["Department", task.departmentName ?? "None"],
    ["Event", task.eventName ?? "None"],
    [
      isOverdue(task) ? "Overdue" : "Due",
      task.dueAt ? formatDateTime(task.dueAt) : "No due date",
    ],
  ];

  return (
    <Page
      eyebrow={task.priority === "urgent" ? "URGENT TASK" : "TASK"}
      title={task.title}>
      {error && <Text style={styles.error}>{error}</Text>}
      {task.description && (
        <Text style={styles.description}>{task.description}</Text>
      )}

      {task.status === "done" ? (
        <View style={[styles.card, styles.completed]}>
          <Text style={styles.completedTitle}>COMPLETED</Text>
          {task.completedAt && (
            <Text style={styles.value}>
              {formatDateTime(task.completedAt)}
              {completedByName ? ` by ${completedByName}` : ""}
            </Text>
          )}
          {task.photoPath ? (
            <TaskPhoto path={task.photoPath} />
          ) : (
            <Text style={styles.noPhoto}>No photo was attached.</Text>
          )}
        </View>
      ) : canUpdate ? (
        <ChipPicker
          label="STATUS"
          options={STATUS_OPTIONS}
          value={blockedReason !== null ? "blocked" : task.status}
          onChange={handleStatus}
        />
      ) : (
        <Text style={styles.status}>{TASK_STATUS_LABELS[task.status]}</Text>
      )}

      {blockedReason !== null ? (
        <>
          <Field
            label="WHAT IS BLOCKING IT?"
            value={blockedReason}
            onChangeText={setBlockedReason}
            placeholder="e.g. Waiting for the storeroom keys"
            maxLength={500}
          />
          <SubmitButton
            label="Report blocked"
            saving={saving}
            onPress={() => saveStatus("blocked", blockedReason)}
          />
        </>
      ) : (
        task.blockedReason && (
          <Text style={styles.blocked}>Blocked: {task.blockedReason}</Text>
        )
      )}

      {canUpdate &&
        !isDone &&
        blockedReason === null &&
        (completing ? (
          <CompleteTaskForm
            saving={saving}
            onComplete={handleComplete}
            onCancel={() => setCompleting(false)}
          />
        ) : (
          <SubmitButton
            label="Mark as completed"
            saving={saving}
            onPress={() => setCompleting(true)}
          />
        ))}

      <View style={styles.card}>
        {details.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>

      {canUpdate && isDone && (
        <TouchableOpacity
          style={styles.button}
          disabled={saving}
          onPress={handleReopen}>
          <Text style={styles.link}>Reopen task</Text>
        </TouchableOpacity>
      )}

      {canEdit && (
        <>
          <TouchableOpacity
            style={styles.button}
            disabled={saving}
            onPress={() =>
              router.push({ pathname: "/task-form", params: { taskId } })
            }>
            <Text style={styles.link}>Edit task</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.button}
            disabled={saving}
            onPress={handleDelete}>
            <Text style={styles.error}>Delete task</Text>
          </TouchableOpacity>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.accent.rose, fontWeight: "700" },
  link: { color: colors.accent.cyan, fontWeight: "700" },
  description: { marginTop: spacing[4], color: colors.text.secondary },
  status: {
    marginTop: spacing[4],
    color: colors.accent.cyan,
    fontWeight: "700",
  },
  blocked: { marginTop: spacing[4], color: colors.accent.amber },
  card: {
    marginTop: spacing[6],
    padding: spacing[4],
    gap: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  completed: { borderColor: colors.accent.emerald },
  completedTitle: {
    color: colors.accent.emerald,
    fontSize: typography.fontSize.xs,
    fontWeight: "800",
  },
  noPhoto: { color: colors.text.muted, fontSize: typography.fontSize.xs },
  row: { flexDirection: "row", gap: spacing[3] },
  label: {
    width: 90,
    color: colors.text.muted,
    fontSize: typography.fontSize.sm,
  },
  value: {
    flex: 1,
    color: colors.text.primary,
    fontSize: typography.fontSize.sm,
  },
  button: { marginTop: spacing[4], padding: spacing[3], alignItems: "center" },
});
