import { toError } from "./errors";
import type { OrganisationRole } from "./organisation";
import { supabase } from "./supabase";

export interface Member {
  userId: string;
  role: OrganisationRole;
  name: string | null;
  email: string | null;
}

const ROLE_ORDER: Record<OrganisationRole, number> = {
  owner: 0,
  admin: 1,
  member: 2,
};

/** Everyone in the organisation, by role and then name. */
export async function getMembers(organisationId: string): Promise<Member[]> {
  const { data: memberships, error } = await supabase
    .from("organisation_members")
    .select("user_id, role")
    .eq("organisation_id", organisationId);

  if (error) throw toError(error);

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in(
      "id",
      memberships.map((membership) => membership.user_id),
    );

  if (profilesError) throw toError(profilesError);

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

  return memberships
    .map((membership): Member => {
      const profile = profileById.get(membership.user_id);

      return {
        userId: membership.user_id,
        role: membership.role as OrganisationRole,
        name: profile?.full_name?.trim() || null,
        email: profile?.email ?? null,
      };
    })
    .sort(
      (a, b) =>
        ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
        getMemberName(a).localeCompare(getMemberName(b)),
    );
}

export function getMemberName(member: Member): string {
  return member.name ?? member.email ?? "Unnamed member";
}

/** People whose name or email contains every word typed, in any order. */
export function searchMembers(members: Member[], query: string): Member[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);

  return members.filter((member) => {
    const text = `${member.name ?? ""} ${member.email ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export async function setMemberRole(
  organisationId: string,
  userId: string,
  role: OrganisationRole,
): Promise<void> {
  const { error } = await supabase.rpc("set_member_role", {
    p_organisation_id: organisationId,
    p_user_id: userId,
    p_role: role,
  });

  if (error) throw toError(error);
}

/** Remove someone, or leave the organisation when given your own ID. */
export async function removeMember(
  organisationId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase.rpc("remove_member", {
    p_organisation_id: organisationId,
    p_user_id: userId,
  });

  if (error) throw toError(error);
}

/**
 * End any voice call a removed person is still in. Returns false if that could
 * not be confirmed; they are already out of the organisation either way.
 */
export async function disconnectRemovedMember(
  organisationId: string,
  userId: string,
): Promise<boolean> {
  const { error } = await supabase.functions.invoke(
    "disconnect-removed-member",
    { body: { organisationId, userId }, timeout: 15000 },
  );

  if (error) console.warn("Voice disconnect failed:", error);
  return !error;
}
