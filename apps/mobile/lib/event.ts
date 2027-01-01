import { toError } from "./errors";
import { supabase } from "./supabase";

export type EventStatus =
  | "draft"
  | "upcoming"
  | "live"
  | "completed"
  | "cancelled";

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  draft: "DRAFT",
  upcoming: "UPCOMING",
  live: "LIVE",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
};

export const EVENT_STATUS_COLORS: Record<EventStatus, string> = {
  draft: "#94A3B8",
  upcoming: "#38BDF8",
  live: "#34D399",
  completed: "#A78BFA",
  cancelled: "#FB7185",
};

export interface Event {
  id: string;
  organisationId: string;
  name: string;
  description: string | null;
  venue: string | null;
  startDate: string | null;
  endDate: string | null;
  status: EventStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventInput {
  organisationId: string;
  name: string;
  description?: string | null;
  venue?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status?: EventStatus;
}

export interface UpdateEventInput {
  name?: string;
  description?: string | null;
  venue?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status?: EventStatus;
}

interface DatabaseEvent {
  id: string;
  organisation_id: string;
  name: string;
  description: string | null;
  venue: string | null;
  start_date: string | null;
  end_date: string | null;
  status: EventStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

function mapEvent(event: DatabaseEvent): Event {
  return {
    id: event.id,
    organisationId: event.organisation_id,
    name: event.name,
    description: event.description,
    venue: event.venue,
    startDate: event.start_date,
    endDate: event.end_date,
    status: event.status,
    createdBy: event.created_by,
    createdAt: event.created_at,
    updatedAt: event.updated_at,
  };
}

export async function getOrganisationEvents(
  organisationId: string,
): Promise<Event[]> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("organisation_id", organisationId)
    .order("start_date", { ascending: true, nullsFirst: false });

  if (error) throw toError(error);

  return (data ?? []).map((event) => mapEvent(event as DatabaseEvent));
}

export async function getEventById(
  eventId: string,
  organisationId: string,
): Promise<Event> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("organisation_id", organisationId)
    .single();

  if (error) throw toError(error);

  return mapEvent(data as DatabaseEvent);
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  const name = input.name.trim();

  if (!name) {
    throw new Error("Event name is required.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw toError(authError);

  if (!user) {
    throw new Error("You must be signed in.");
  }

  const { data, error } = await supabase
    .from("events")
    .insert({
      organisation_id: input.organisationId,
      name,
      description: input.description?.trim() || null,
      venue: input.venue?.trim() || null,
      start_date: input.startDate || null,
      end_date: input.endDate || null,
      status: input.status ?? "draft",
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) throw toError(error);

  return mapEvent(data as DatabaseEvent);
}

export async function updateEvent(
  eventId: string,
  organisationId: string,
  input: UpdateEventInput,
): Promise<Event> {
  const updates: Record<string, unknown> = {};

  if (input.name !== undefined) {
    const name = input.name.trim();

    if (!name) {
      throw new Error("Event name is required.");
    }

    updates.name = name;
  }

  if (input.description !== undefined) {
    updates.description = input.description?.trim() || null;
  }

  if (input.venue !== undefined) {
    updates.venue = input.venue?.trim() || null;
  }

  if (input.startDate !== undefined) {
    updates.start_date = input.startDate;
  }

  if (input.endDate !== undefined) {
    updates.end_date = input.endDate;
  }

  if (input.status !== undefined) {
    updates.status = input.status;
  }

  if (Object.keys(updates).length === 0) {
    throw new Error("No event changes provided.");
  }

  const { data, error } = await supabase
    .from("events")
    .update(updates)
    .eq("id", eventId)
    .eq("organisation_id", organisationId)
    .select("*")
    .single();

  if (error) throw toError(error);

  return mapEvent(data as DatabaseEvent);
}

export async function deleteEvent(
  eventId: string,
  organisationId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("events")
    .delete()
    .eq("id", eventId)
    .eq("organisation_id", organisationId)
    .select("id");

  if (error) throw toError(error);

  // A delete blocked by access rules succeeds without removing anything.
  if (!data?.length) {
    throw new Error("This event was not deleted. You may not have permission.");
  }
}
