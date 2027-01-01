import { toError } from "./errors";
import { getMyId, supabase } from "./supabase";

/** Only the latest emergencies are loaded. */
const HISTORY_LIMIT = 50;

export type EmergencyType = "medical" | "technical" | "logistics";

export const EMERGENCY_TYPE_LABELS: Record<EmergencyType, string> = {
  medical: "Medical",
  technical: "Technical",
  logistics: "Logistics",
};

export interface Emergency {
  id: string;
  type: EmergencyType;
  location: string;
  createdById: string | null;
  createdAt: string;
  /** Who accepted it or was assigned to it. */
  responderId: string | null;
  acceptedAt: string | null;
  resolvedById: string | null;
  resolvedAt: string | null;
  isMine: boolean;
  isIgnored: boolean;
}

const COLUMNS =
  "id, type, location, created_by, created_at, responder_id, accepted_at, resolved_by, resolved_at, ignored_by";

interface DatabaseEmergency {
  id: string;
  type: EmergencyType;
  location: string;
  created_by: string | null;
  created_at: string;
  responder_id: string | null;
  accepted_at: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  ignored_by: string[];
}

function mapEmergency(row: DatabaseEmergency, myId: string): Emergency {
  return {
    id: row.id,
    type: row.type,
    location: row.location,
    createdById: row.created_by,
    createdAt: row.created_at,
    responderId: row.responder_id,
    acceptedAt: row.accepted_at,
    resolvedById: row.resolved_by,
    resolvedAt: row.resolved_at,
    isMine: row.created_by === myId,
    isIgnored: row.ignored_by.includes(myId),
  };
}

/** Whether nobody is responding yet. */
export function needsHelp(emergency: Emergency): boolean {
  return !emergency.resolvedAt && !emergency.responderId;
}

/** Latest emergencies in the organisation, newest first. */
export async function getEmergencies(
  organisationId: string,
): Promise<Emergency[]> {
  const myId = await getMyId();
  const { data, error } = await supabase
    .from("emergencies")
    .select(COLUMNS)
    .eq("organisation_id", organisationId)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  if (error) throw toError(error);
  return (data as DatabaseEmergency[]).map((row) => mapEmergency(row, myId));
}

export async function getEmergency(emergencyId: string): Promise<Emergency> {
  const myId = await getMyId();
  const { data, error } = await supabase
    .from("emergencies")
    .select(COLUMNS)
    .eq("id", emergencyId)
    .single();

  if (error) throw toError(error);
  return mapEmergency(data as DatabaseEmergency, myId);
}

/** Ask everyone in the organisation for help. Returns the new emergency's ID. */
export async function askForHelp(
  organisationId: string,
  type: EmergencyType,
  location: string,
): Promise<string> {
  const { data, error } = await supabase
    .from("emergencies")
    .insert({ organisation_id: organisationId, type, location: location.trim() })
    .select("id")
    .single();

  if (error) throw toError(error);
  return data.id;
}

/** Take an emergency. Fails, naming the responder, if someone else was first. */
export async function acceptEmergency(emergencyId: string): Promise<void> {
  const { error } = await supabase.rpc("accept_emergency", {
    p_emergency_id: emergencyId,
  });
  if (error) throw toError(error);
}

export async function ignoreEmergency(emergencyId: string): Promise<void> {
  const { error } = await supabase.rpc("ignore_emergency", {
    p_emergency_id: emergencyId,
  });
  if (error) throw toError(error);
}

/**
 * Give an emergency to someone as an urgent task. Fails if somebody other than
 * `currentResponderId` has accepted it in the meantime.
 */
export async function assignEmergency(
  emergencyId: string,
  userId: string,
  currentResponderId: string | null,
): Promise<void> {
  const { error } = await supabase.rpc("assign_emergency", {
    p_emergency_id: emergencyId,
    p_user_id: userId,
    p_current_responder_id: currentResponderId,
  });
  if (error) throw toError(error);
}

export async function resolveEmergency(emergencyId: string): Promise<void> {
  const { error } = await supabase.rpc("resolve_emergency", {
    p_emergency_id: emergencyId,
  });
  if (error) throw toError(error);
}
