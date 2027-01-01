import type { Event } from "./event";

export interface ScheduleSection {
  title: string;
  data: Event[];
}

/**
 * Put every event in exactly one section, so none can go missing. Events arrive
 * sorted by start date, with undated ones last.
 */
export function buildSchedule(events: Event[], now: Date): ScheduleSection[] {
  const live: Event[] = [];
  const undated: Event[] = [];
  const past: Event[] = [];
  const cancelled: Event[] = [];
  const upcoming = new Map<string, Event[]>();

  for (const event of events) {
    const lastMoment = event.endDate ?? event.startDate;

    if (event.status === "cancelled") {
      cancelled.push(event);
    } else if (event.status === "live") {
      live.push(event);
    } else if (event.status === "completed") {
      past.push(event);
    } else if (!event.startDate) {
      undated.push(event);
    } else if (lastMoment && new Date(lastMoment) < now) {
      // The date has gone by, but nobody has marked it completed.
      past.push(event);
    } else {
      const month = new Date(event.startDate)
        .toLocaleDateString("en-IN", { month: "long", year: "numeric" })
        .toUpperCase();
      upcoming.set(month, [...(upcoming.get(month) ?? []), event]);
    }
  }

  return [
    { title: "LIVE NOW", data: live },
    ...[...upcoming].map(([title, data]) => ({ title, data })),
    { title: "DATE NOT SET", data: undated },
    // Most recent first.
    { title: "PAST", data: past.reverse() },
    { title: "CANCELLED", data: cancelled },
  ];
}
