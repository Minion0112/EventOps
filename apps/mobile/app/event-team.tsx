import React from "react";
import { useLocalSearchParams } from "expo-router";
import { colors } from "@event-ops/config";

import { AssignmentScreen } from "../components/AssignmentScreen";
import type { RoleOption } from "../components/RoleSheet";
import type { EventRole } from "../lib/assignment";

const ROLES: RoleOption<EventRole>[] = [
  {
    role: "event_admin",
    label: "Event admin",
    plural: "EVENT ADMINS",
    color: colors.accent.emerald,
    desc: "Runs this event.",
  },
  {
    role: "team_lead",
    label: "Team lead",
    plural: "TEAM LEADS",
    color: colors.accent.cyan,
    desc: "Leads a group of volunteers at this event.",
  },
  {
    role: "volunteer",
    label: "Volunteer",
    plural: "VOLUNTEERS",
    color: colors.text.secondary,
    desc: "Helps at this event.",
  },
];

export default function EventTeamScreen() {
  const { eventId, name } = useLocalSearchParams<{
    eventId: string;
    name: string;
  }>();

  return (
    <AssignmentScreen
      kind="event"
      id={eventId}
      eyebrow="EVENT TEAM"
      title={name}
      roles={ROLES}
      removeLabel="Remove from event"
      emptyText="You can see this team once you are assigned to the event."
    />
  );
}
