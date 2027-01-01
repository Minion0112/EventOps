import type { DepartmentRole } from "./assignment";
import { toError } from "./errors";
import { supabase } from "./supabase";

export interface Department {
  id: string;
  name: string;
  memberIds: string[];
  leadIds: string[];
}

export async function getDepartments(
  organisationId: string,
): Promise<Department[]> {
  const { data, error } = await supabase
    .from("departments")
    .select("id, name, department_members (user_id, role)")
    .eq("organisation_id", organisationId)
    .order("name");

  if (error) throw toError(error);

  return data.map((department) => {
    const people = department.department_members as {
      user_id: string;
      role: DepartmentRole;
    }[];

    return {
      id: department.id,
      name: department.name,
      memberIds: people.map((person) => person.user_id),
      leadIds: people
        .filter((person) => person.role === "lead")
        .map((person) => person.user_id),
    };
  });
}

/** Create a department. The database creates its voice channel with it. */
export async function createDepartment(
  organisationId: string,
  name: string,
): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Enter a name for the department.");

  const { error } = await supabase
    .from("departments")
    .insert({ organisation_id: organisationId, name: trimmedName });

  if (error?.code === "23505") {
    throw new Error(`There is already a department called "${trimmedName}".`);
  }
  if (error) throw toError(error);
}

/** Delete a department along with its assignments and voice channel. */
export async function deleteDepartment(departmentId: string): Promise<void> {
  const { data, error } = await supabase
    .from("departments")
    .delete()
    .eq("id", departmentId)
    .select("id");

  if (error) throw toError(error);

  // A delete blocked by access rules succeeds without removing anything.
  if (data.length === 0) {
    throw new Error("It no longer exists, or you don't have permission.");
  }
}
