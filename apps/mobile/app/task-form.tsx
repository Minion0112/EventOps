import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors } from "@event-ops/config";

import { DateTimeField } from "../components/DateTimeField";
import { ChipPicker, Field, Page, SubmitButton } from "../components/Form";
import { PersonPicker } from "../components/PersonPicker";
import { useOrganisation } from "../context/OrganisationContext";
import { showError } from "../lib/errors";
import { fromParts, NO_DATE_TIME, toParts } from "../lib/eventDate";
import { getMemberName, getMembers, type Member } from "../lib/member";
import {
  createTask,
  getTask,
  updateTask,
  type Priority,
  type Task,
} from "../lib/task";
import { useScopeOptions, type ScopeOption } from "../lib/useScopeOptions";

/** Keep the task's current choice listed even if the user could not pick it. */
function withCurrent(
  options: ScopeOption[],
  id: string | null,
  name: string | null,
): ScopeOption[] {
  return id && !options.some((option) => option.value === id)
    ? [...options, { value: id, label: name ?? "Current" }]
    : options;
}

/** Create a task, or edit one when opened with a `taskId`. */
export default function TaskFormScreen() {
  const router = useRouter();
  const { taskId } = useLocalSearchParams<{ taskId?: string }>();
  const { activeOrganisation } = useOrganisation();
  const organisationId = activeOrganisation?.id;
  const { options, error: optionsError } = useScopeOptions();

  const [people, setPeople] = useState<Member[] | null>(null);
  const [original, setOriginal] = useState<Task | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [due, setDue] = useState(NO_DATE_TIME);
  const [eventId, setEventId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!organisationId) return;
    let cancelled = false;

    Promise.all([getMembers(organisationId), taskId ? getTask(taskId) : null])
      .then(([members, task]) => {
        if (cancelled) return;

        if (task) {
          setOriginal(task);
          setTitle(task.title);
          setDescription(task.description ?? "");
          setPriority(task.priority);
          setDue(toParts(task.dueAt));
          setEventId(task.eventId);
          setDepartmentId(task.departmentId);
          setAssigneeId(task.assigneeId);
        }
        setPeople(
          members.sort((a, b) =>
            getMemberName(a).localeCompare(getMemberName(b)),
          ),
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [organisationId, taskId]);

  const handleSave = async () => {
    if (!organisationId || !options) return;

    let dueAt: string | null;
    try {
      dueAt = fromParts(due, "due")?.toISOString() ?? null;
    } catch (err) {
      showError("Check the due date", err);
      return;
    }

    if (!options.scope.isAdmin && !departmentId && !eventId) {
      Alert.alert(
        "Choose where it belongs",
        "Pick a department or event that you lead.",
      );
      return;
    }

    const input = {
      title,
      description,
      priority,
      dueAt,
      eventId,
      departmentId,
      assigneeId,
    };

    try {
      setSaving(true);
      if (taskId) await updateTask(taskId, input);
      else await createTask(organisationId, input);
      router.back();
    } catch (err) {
      showError("Task not saved", err);
    } finally {
      setSaving(false);
    }
  };

  const heading = taskId ? "Edit task" : "New task";
  const problem = error ?? optionsError;

  if (problem || !options || !people) {
    return (
      <Page eyebrow="TASKS" title={heading}>
        {problem ? (
          <Text style={{ color: colors.accent.rose }}>{problem}</Text>
        ) : (
          <ActivityIndicator color={colors.accent.cyan} />
        )}
      </Page>
    );
  }

  const isInDepartment = (userId: string, department: string | null) =>
    department === null ||
    (options.departmentMembers[department] ?? []).includes(userId);
  const assignable = people.filter((person) =>
    isInDepartment(person.userId, departmentId),
  );

  const handleDepartment = (department: string | null) => {
    setDepartmentId(department);
    // Only someone in the chosen department can stay assigned.
    if (assigneeId && !isInDepartment(assigneeId, department)) {
      setAssigneeId(null);
    }
  };

  const none = { value: null, label: "None" };
  const departments = withCurrent(
    options.departments,
    original?.departmentId ?? null,
    original?.departmentName ?? null,
  );
  const events = withCurrent(
    options.events,
    original?.eventId ?? null,
    original?.eventName ?? null,
  );

  return (
    <Page eyebrow="TASKS" title={heading}>
      <Field
        label="TITLE *"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Set up the registration desk"
        maxLength={120}
      />
      <Field
        label="DETAILS"
        value={description}
        onChangeText={setDescription}
        placeholder="Anything they need to know"
        multiline
        maxLength={2000}
      />
      <ChipPicker<Priority>
        label="PRIORITY"
        value={priority}
        onChange={setPriority}
        options={[
          { value: "normal", label: "Normal" },
          { value: "urgent", label: "Urgent" },
        ]}
      />
      {departments.length > 0 && (
        <ChipPicker<string | null>
          label="DEPARTMENT"
          value={departmentId}
          onChange={handleDepartment}
          options={[none, ...departments]}
        />
      )}
      <PersonPicker
        label="ASSIGN TO"
        selected={people.find((person) => person.userId === assigneeId) ?? null}
        people={assignable}
        listName={
          departments.find((item) => item.value === departmentId)?.label ??
          "Everyone"
        }
        onChange={setAssigneeId}
      />
      {events.length > 0 && (
        <ChipPicker<string | null>
          label="EVENT"
          value={eventId}
          onChange={setEventId}
          options={[none, ...events]}
        />
      )}
      <DateTimeField name="Due" value={due} onChange={setDue} />
      <SubmitButton
        label={taskId ? "Save changes" : "Create task"}
        saving={saving}
        onPress={handleSave}
      />
    </Page>
  );
}
