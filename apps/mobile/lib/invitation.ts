import { toError } from "./errors";
import { supabase } from "./supabase";

export type InvitationStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "revoked"
  | "expired";

export interface IncomingInvitation {
  id: string;
  organisationId: string;
  organisationName: string;
  organisationDescription: string | null;
  invitedEmail: string;
  invitedBy: string;
  invitedByName: string | null;
  invitedByEmail: string | null;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
}

export interface SentInvitation {
  id: string;
  organisationId: string;
  invitedEmail: string;
  invitedBy: string;
  status: InvitationStatus;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

interface DatabaseIncomingInvitation {
  id: string;
  organisation_id: string;
  organisation_name: string;
  organisation_description: string | null;
  invited_email: string;
  invited_by: string;
  invited_by_name: string | null;
  invited_by_email: string | null;
  status: InvitationStatus;
  expires_at: string;
  created_at: string;
}

interface DatabaseSentInvitation {
  id: string;
  organisation_id: string;
  invited_email: string;
  invited_by: string;
  status: InvitationStatus;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

function mapIncomingInvitation(
  row: DatabaseIncomingInvitation,
): IncomingInvitation {
  return {
    id: row.id,
    organisationId: row.organisation_id,
    organisationName: row.organisation_name,
    organisationDescription: row.organisation_description,
    invitedEmail: row.invited_email,
    invitedBy: row.invited_by,
    invitedByName: row.invited_by_name,
    invitedByEmail: row.invited_by_email,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

function mapSentInvitation(row: DatabaseSentInvitation): SentInvitation {
  return {
    id: row.id,
    organisationId: row.organisation_id,
    invitedEmail: row.invited_email,
    invitedBy: row.invited_by,
    status: row.status,
    expiresAt: row.expires_at,
    acceptedAt: row.accepted_at,
    createdAt: row.created_at,
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function getMyInvitations(): Promise<IncomingInvitation[]> {
  const { data, error } = await supabase.rpc("get_my_invitations");

  if (error) throw toError(error);

  return ((data ?? []) as DatabaseIncomingInvitation[]).map(
    mapIncomingInvitation,
  );
}

export async function getOrganisationInvitations(
  organisationId: string,
): Promise<SentInvitation[]> {
  if (!organisationId) {
    throw new Error("Organisation ID is required.");
  }

  const { data, error } = await supabase.rpc("get_organisation_invitations", {
    p_organisation_id: organisationId,
  });

  if (error) throw toError(error);

  return ((data ?? []) as DatabaseSentInvitation[]).map(mapSentInvitation);
}

export async function inviteMemberByEmail(
  organisationId: string,
  email: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new Error("Please enter a valid email address.");
  }

  const { error } = await supabase.rpc("create_organisation_invitation", {
    p_organisation_id: organisationId,
    p_email: normalizedEmail,
  });

  if (error) throw toError(error);
}

export async function acceptInvitation(invitationId: string): Promise<string> {
  if (!invitationId) {
    throw new Error("Invitation ID is required.");
  }

  const { data, error } = await supabase.rpc("accept_invitation", {
    p_invitation_id: invitationId,
  });

  if (error) throw toError(error);

  if (!data) {
    throw new Error("Unable to accept invitation.");
  }

  return data as string;
}

export async function declineInvitation(invitationId: string): Promise<void> {
  if (!invitationId) {
    throw new Error("Invitation ID is required.");
  }

  const { error } = await supabase.rpc("decline_invitation", {
    p_invitation_id: invitationId,
  });

  if (error) throw toError(error);
}

export async function revokeInvitation(invitationId: string): Promise<void> {
  if (!invitationId) {
    throw new Error("Invitation ID is required.");
  }

  const { error } = await supabase.rpc("revoke_invitation", {
    p_invitation_id: invitationId,
  });

  if (error) throw toError(error);
}
