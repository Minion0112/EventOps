/** Show a stored date and time in the phone's time zone. */
export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** A date and time being picked in a form. Each part is empty until chosen. */
export interface DateTimeParts {
  /** YYYY-MM-DD */
  day: string;
  /** 24-hour HH:mm */
  time: string;
}

export const NO_DATE_TIME: DateTimeParts = { day: "", time: "" };

const pad = (value: number) => String(value).padStart(2, "0");

export function toDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Split a stored date for a form, in the phone's time zone. */
export function toParts(value: string | null): DateTimeParts {
  if (!value) return NO_DATE_TIME;

  const date = new Date(value);
  return {
    day: toDay(date),
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

/**
 * Combine picked parts into a date, or null if neither is set. Throws a message
 * for the user if only one is. `name` is the field, such as "start".
 */
export function fromParts(
  { day, time }: DateTimeParts,
  name: string,
): Date | null {
  if (!day && !time) return null;
  if (!day) throw new Error(`Choose the ${name} date as well.`);
  if (!time) throw new Error(`Choose the ${name} time as well.`);

  return toLocalDate(day, time);
}

function toLocalDate(day: string, time = "00:00"): Date {
  const [year, month, date] = day.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year, month - 1, date, hours, minutes);
}

/** An event's start and end for saving. Throws a message if they don't work. */
export function readEventDates(
  start: DateTimeParts,
  end: DateTimeParts,
): { startDate: string | null; endDate: string | null } {
  const startDate = fromParts(start, "start");
  const endDate = fromParts(end, "end");

  if (startDate && endDate && endDate < startDate) {
    throw new Error("The event cannot end before it starts.");
  }

  return {
    startDate: startDate?.toISOString() ?? null,
    endDate: endDate?.toISOString() ?? null,
  };
}

/** Days of a month for a calendar grid, with blanks before the 1st. */
export function getMonthCells(month: Date): (string | null)[] {
  const year = month.getFullYear();
  const index = month.getMonth();
  const blanks = new Date(year, index, 1).getDay();
  const days = new Date(year, index + 1, 0).getDate();

  return [
    ...Array<null>(blanks).fill(null),
    ...Array.from({ length: days }, (_, day) =>
      toDay(new Date(year, index, day + 1)),
    ),
  ];
}

export function formatMonth(month: Date): string {
  return month.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function formatDay(day: string): string {
  return toLocalDate(day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Split 24-hour HH:mm into the parts of a 12-hour clock. */
export function splitTime(time: string): {
  hour: number;
  minute: number;
  isPm: boolean;
} {
  const [hours, minute] = time.split(":").map(Number);
  return { hour: hours % 12 || 12, minute, isPm: hours >= 12 };
}

/** Join 12-hour clock parts into 24-hour HH:mm. */
export function toTime(hour: number, minute: number, isPm: boolean): string {
  return `${pad((hour % 12) + (isPm ? 12 : 0))}:${pad(minute)}`;
}

export function formatTime(time: string): string {
  const { hour, minute, isPm } = splitTime(time);
  return `${hour}:${pad(minute)} ${isPm ? "PM" : "AM"}`;
}
