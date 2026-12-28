import { toError } from "./errors";
import { supabase } from "./supabase";

export type OrganisationRole = "owner" | "admin" | "member";

export interface Organisation {
  id: string;
  name: string;
  description: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  role: OrganisationRole;
}

interface DatabaseOrganisation {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

function mapOrganisation(
  organisation: DatabaseOrganisation,
  role: OrganisationRole,
): Organisation {
  return {
    id: organisation.id,
    name: organisation.name,
    description: organisation.description,
    createdBy: organisation.created_by,
    createdAt: organisation.created_at,
    updatedAt: organisation.updated_at,
    role,
  };
}

export async function getMyOrganisations(): Promise<Organisation[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw toError(authError);
  if (!user) throw new Error("You must be signed in.");

  const { data, error } = await supabase
    .from("organisation_members")
    .select(
      `
      role,
      organisations (
        id,
        name,
        description,
        created_by,
        created_at,
        updated_at
      )
    `,
    )
    .eq("user_id", user.id);

  if (error) throw toError(error);

  return (data ?? [])
    .filter((membership) => membership.organisations !== null)
    .map((membership) => {
      const organisation =
        membership.organisations as unknown as DatabaseOrganisation;

      return mapOrganisation(organisation, membership.role as OrganisationRole);
    });
}

export async function createOrganisation(
  name: string,
  description?: string,
): Promise<Organisation> {
  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error("Organisation name is required.");
  }

  const { data, error } = await supabase.rpc("create_organisation", {
    p_name: trimmedName,
    p_description: description?.trim() || null,
  });

  if (error) throw toError(error);

  if (!data) {
    throw new Error("Organisation creation returned no data.");
  }

  return mapOrganisation(data as DatabaseOrganisation, "owner");
}

export async function deleteOrganisation(
  organisationId: string,
): Promise<void> {
  if (!organisationId) {
    throw new Error("Organisation ID is required.");
  }

  const { error } = await supabase.rpc("delete_organisation", {
    p_organisation_id: organisationId,
  });

  if (error) throw toError(error);
}
