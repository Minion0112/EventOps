import React, { useCallback, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { colors, radius, spacing, typography } from "@event-ops/config";

import { ListScreen, Segments } from "../../components/ListScreen";
import { useOrganisation } from "../../context/OrganisationContext";
import { formatDateTime } from "../../lib/eventDate";
import { getMemberName, getMembers } from "../../lib/member";
import { canManageSomething, getMyScope } from "../../lib/scope";
import { getMyId } from "../../lib/supabase";
import {
  getTasks,
  isOverdue,
  TASK_STATUS_LABELS,
  type Task,
  type TaskStatus,
} from "../../lib/task";
import { useLiveData } from "../../lib/useLiveData";

const STATUS_ORDER: TaskStatus[] = ["blocked", "in_progress", "todo", "done"];

export default function TasksScreen() {
  const router = useRouter();
  const { activeOrganisation } = useOrganisation();
  const [filter, setFilter] = useState<"mine" | "all">("mine");

  const load = useCallback(async () => {
    if (!activeOrganisation) return null;

    const [tasks, members, scope, myId] = await Promise.all([
      getTasks(activeOrganisation.id),
      getMembers(activeOrganisation.id),
      getMyScope(activeOrganisation),
      getMyId(),
    ]);

    return {
      tasks,
      names: new Map(
        members.map((member) => [member.userId, getMemberName(member)]),
      ),
      canCreate: canManageSomething(scope),
      myId,
    };
  }, [activeOrganisation]);

  const { data, error, refreshing, refresh } = useLiveData(
    "tasks",
    activeOrganisation?.id,
    load,
  );

  const mine = data?.tasks.filter((task) => task.assigneeId === data.myId);
  const shown = filter === "mine" ? mine : data?.tasks;
  const countOpen = (tasks?: Task[]) =>
    tasks ? ` (${tasks.filter((task) => task.status !== "done").length})` : "";

  const describePlace = (task: Task) =>
    [task.departmentName, task.eventName].filter(Boolean).join(" · ");

  return (
    <ListScreen
      title="Tasks"
      subtitle={activeOrganisation?.name}
      sections={
        shown &&
        STATUS_ORDER.map((status) => ({
          title: TASK_STATUS_LABELS[status].toUpperCase(),
          data: shown.filter((task) => task.status === status),
        }))
      }
      emptyText={
        filter === "mine" ? "Nothing is assigned to you." : "No tasks yet."
      }
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
      controls={
        <Segments
          value={filter}
          onChange={setFilter}
          options={[
            { value: "mine", label: `My tasks${countOpen(mine)}` },
            { value: "all", label: `All${countOpen(data?.tasks)}` },
          ]}
        />
      }
      action={
        data?.canCreate
          ? { label: "+ New task", onPress: () => router.push("/task-form") }
          : undefined
      }
      renderItem={(task) => (
        <TouchableOpacity
          style={[styles.card, task.status === "done" && styles.done]}
          onPress={() =>
            router.push({
              pathname: "/task-details",
              params: { taskId: task.id },
            })
          }>
          <View style={styles.top}>
            <Text style={styles.title}>{task.title}</Text>
            {task.priority === "urgent" && (
              <Text style={styles.urgent}>URGENT</Text>
            )}
          </View>

          <Text style={styles.detail}>
            {task.assigneeId
              ? task.assigneeId === data?.myId
                ? "You"
                : (data?.names.get(task.assigneeId) ?? "Unknown")
              : "Unassigned"}
            {describePlace(task) ? ` · ${describePlace(task)}` : ""}
          </Text>

          {task.completedAt && (
            <Text style={styles.detail}>
              Completed {formatDateTime(task.completedAt)}
              {task.photoPath ? " · Photo attached" : ""}
            </Text>
          )}

          {task.dueAt && task.status !== "done" && (
            <Text style={[styles.detail, isOverdue(task) && styles.overdue]}>
              {isOverdue(task) ? "Overdue: " : "Due "}
              {formatDateTime(task.dueAt)}
            </Text>
          )}

          {task.blockedReason && (
            <Text style={styles.blocked}>Blocked: {task.blockedReason}</Text>
          )}
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing[4],
    gap: spacing[1],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.card,
  },
  done: { opacity: 0.6 },
  top: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
  title: { flex: 1, color: colors.text.primary, fontWeight: "700" },
  urgent: { color: colors.accent.rose, fontSize: 10, fontWeight: "800" },
  detail: { color: colors.text.secondary, fontSize: typography.fontSize.xs },
  overdue: { color: colors.accent.rose, fontWeight: "700" },
  blocked: { color: colors.accent.amber, fontSize: typography.fontSize.xs },
});
