import { toError } from "./errors";
import type { Organisation } from "./organisation";
import { getMyId, supabase } from "./supabase";

/** Where the current user may manage tasks and post announcements. */
export interface MyScope {
  /** Owners and admins can manage everything. */
  isAdmin: boolean;
  departmentIds: string[];
  eventIds: string[];
}

/** Mirrors can_manage_scope() in the database, which has the final say. */
export async function getMyScope(organisation: Organisation): Promise<MyScope> {
  if (organisation.role !== "member") {
    return { isAdmin: true, departmentIds: [], eventIds: [] };
  }

  const userId = await getMyId();
  const [departments, events] = await Promise.all([
    supabase
      .from("department_members")
      .select("department_id")
      .eq("organisation_id", organisation.id)
      .eq("user_id", userId)
      .eq("role", "lead"),
    supabase
      .from("event_members")
      .select("event_id")
      .eq("organisation_id", organisation.id)
      .eq("user_id", userId)
      .in("role", ["event_admin", "team_lead"]),
  ]);

  if (departments.error) throw toError(departments.error);
  if (events.error) throw toError(events.error);

  return {
    isAdmin: false,
    departmentIds: departments.data.map((row) => row.department_id),
    eventIds: events.data.map((row) => row.event_id),
  };
}

export function canManageSomething(scope: MyScope): boolean {
  return (
    scope.isAdmin || scope.departmentIds.length > 0 || scope.eventIds.length > 0
  );
}

export function canManage(
  scope: MyScope,
  item: { departmentId: string | null; eventId: string | null },
): boolean {
  return (
    scope.isAdmin ||
    (item.departmentId !== null &&
      scope.departmentIds.includes(item.departmentId)) ||
    (item.eventId !== null && scope.eventIds.includes(item.eventId))
  );
}
