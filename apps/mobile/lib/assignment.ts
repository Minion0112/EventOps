/**
 * Who is on an event's team or in a department. Both work the same way: one
 * row per person with a role, which only owners and admins can change.
 */

import { toError } from "./errors";
import { supabase } from "./supabase";

export type EventRole = "event_admin" | "team_lead" | "volunteer";
export type DepartmentRole = "lead" | "member";

export interface AssignmentGroup {
  kind: "event" | "department";
  id: string;
  organisationId: string;
}

const TABLES = {
  event: { table: "event_members", idColumn: "event_id" },
  department: { table: "department_members", idColumn: "department_id" },
} as const;

/** Role by user ID, for everyone assigned that the current user may see. */
export async function getAssignments(
  group: AssignmentGroup,
): Promise<Record<string, string>> {
  const { table, idColumn } = TABLES[group.kind];

  const { data, error } = await supabase
    .from(table)
    .select("user_id, role")
    .eq(idColumn, group.id);

  if (error) throw toError(error);

  return Object.fromEntries(data.map((row) => [row.user_id, row.role]));
}

/** Add someone (`from` is null), change their role, or remove them (`to` is null). */
export async function setAssignment(
  group: AssignmentGroup,
  userId: string,
  from: string | null,
  to: string | null,
): Promise<void> {
  const { table, idColumn } = TABLES[group.kind];

  if (from === null) {
    const { error } = await supabase.from(table).insert({
      [idColumn]: group.id,
      organisation_id: group.organisationId,
      user_id: userId,
      role: to,
    });

    if (error?.code === "23505") {
      throw new Error("Someone else has just added this person.");
    }
    if (error?.code === "23503") {
      throw new Error("This person is no longer a member of the organisation.");
    }
    if (error) throw toError(error);
    return;
  }

  const query =
    to === null
      ? supabase.from(table).delete()
      : supabase.from(table).update({ role: to });

  const { data, error } = await query
    .eq(idColumn, group.id)
    .eq("user_id", userId)
    .select("user_id");

  if (error) throw toError(error);

  // A change blocked by access rules succeeds without touching any row.
  if (data.length === 0) {
    throw new Error("This person has been removed, or your role has changed.");
  }
}
