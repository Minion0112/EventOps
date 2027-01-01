import { toError } from "./errors";
import {
  removeUnusedPhoto,
  uploadTaskPhoto,
  type PickedPhoto,
} from "./photo";
import { supabase } from "./supabase";

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
export type Priority = "normal" | "urgent";

export interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: Priority;
  status: TaskStatus;
  blockedReason: string | null;
  dueAt: string | null;
  eventId: string | null;
  eventName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  assigneeId: string | null;
  assignedById: string | null;
  completedAt: string | null;
  completedById: string | null;
  /** Where the photo attached on completion is stored. */
  photoPath: string | null;
}

/** The parts of a task its lead can edit. */
export interface TaskInput {
  title: string;
  description: string;
  priority: Priority;
  dueAt: string | null;
  eventId: string | null;
  departmentId: string | null;
  assigneeId: string | null;
}

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

const COLUMNS =
  "id, title, description, priority, status, blocked_reason, due_at, event_id, department_id, assignee_id, assigned_by, completed_at, completed_by, completion_photo_path, events (name), departments (name)";

interface DatabaseTask {
  id: string;
  title: string;
  description: string | null;
  priority: Priority;
  status: TaskStatus;
  blocked_reason: string | null;
  due_at: string | null;
  event_id: string | null;
  department_id: string | null;
  assignee_id: string | null;
  assigned_by: string | null;
  completed_at: string | null;
  completed_by: string | null;
  completion_photo_path: string | null;
  events: { name: string } | null;
  departments: { name: string } | null;
}

function mapTask(task: DatabaseTask): Task {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    status: task.status,
    blockedReason: task.blocked_reason,
    dueAt: task.due_at,
    eventId: task.event_id,
    eventName: task.events?.name ?? null,
    departmentId: task.department_id,
    departmentName: task.departments?.name ?? null,
    assigneeId: task.assignee_id,
    assignedById: task.assigned_by,
    completedAt: task.completed_at,
    completedById: task.completed_by,
    photoPath: task.completion_photo_path,
  };
}

/** Every task in the organisation: urgent first, then by due date. */
export async function getTasks(organisationId: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(COLUMNS)
    .eq("organisation_id", organisationId)
    .order("priority", { ascending: false })
    .order("due_at", { ascending: true, nullsFirst: false })
    .order("created_at");

  if (error) throw toError(error);

  return (data as unknown as DatabaseTask[]).map(mapTask);
}

export async function getTask(taskId: string): Promise<Task> {
  const { data, error } = await supabase
    .from("tasks")
    .select(COLUMNS)
    .eq("id", taskId)
    .single();

  if (error) throw toError(error);

  return mapTask(data as unknown as DatabaseTask);
}

function toColumns(input: TaskInput) {
  const title = input.title.trim();
  if (!title) throw new Error("Enter a title for the task.");

  return {
    title,
    description: input.description.trim() || null,
    priority: input.priority,
    due_at: input.dueAt,
    event_id: input.eventId,
    department_id: input.departmentId,
    assignee_id: input.assigneeId,
  };
}

export async function createTask(
  organisationId: string,
  input: TaskInput,
): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .insert({ organisation_id: organisationId, ...toColumns(input) });

  if (error) throw toError(error);
}

export async function updateTask(
  taskId: string,
  input: TaskInput,
): Promise<void> {
  const { data, error } = await supabase
    .from("tasks")
    .update(toColumns(input))
    .eq("id", taskId)
    .select("id");

  if (error) throw toError(error);
  // A change blocked by access rules succeeds without touching any row.
  if (data.length === 0) {
    throw new Error("It no longer exists, or you don't have permission.");
  }
}

/** Mark a task as done, with an optional photo of the result. */
export async function completeTask(
  organisationId: string,
  taskId: string,
  photo: PickedPhoto | null,
): Promise<void> {
  const photoPath = photo
    ? await uploadTaskPhoto(organisationId, taskId, photo)
    : null;

  const { error } = await supabase.rpc("complete_task", {
    p_task_id: taskId,
    p_photo_path: photoPath,
  });

  if (error) {
    if (photoPath) await removeUnusedPhoto(photoPath);
    throw toError(error);
  }
}

/** Change a task's status. Use completeTask() to mark it as done. */
export async function setTaskStatus(
  taskId: string,
  status: Exclude<TaskStatus, "done">,
  blockedReason?: string,
): Promise<void> {
  const { error } = await supabase.rpc("set_task_status", {
    p_task_id: taskId,
    p_status: status,
    p_blocked_reason: blockedReason ?? null,
  });

  if (error) throw toError(error);
}

export async function deleteTask(taskId: string): Promise<void> {
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .select("id");

  if (error) throw toError(error);
  if (data.length === 0) {
    throw new Error("It no longer exists, or you don't have permission.");
  }
}

export function isOverdue(task: Task): boolean {
  return (
    task.status !== "done" &&
    task.dueAt !== null &&
    new Date(task.dueAt) < new Date()
  );
}
