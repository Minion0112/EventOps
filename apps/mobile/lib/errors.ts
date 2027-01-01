import { Alert } from "react-native";

/** Show a failed action to the user. */
export function showError(title: string, error: unknown): void {
  Alert.alert(
    title,
    error instanceof Error ? error.message : "Please try again.",
  );
}

/**
 * Turn a Supabase error into a real `Error` with a message worth showing.
 * PostgREST errors are plain objects, so `instanceof Error` checks miss them.
 */
export function toError(error: { message: string; code?: string }): Error {
  if (/network request failed|failed to fetch/i.test(error.message)) {
    return new Error("Can't reach the server. Check your internet connection.");
  }

  // PostgREST: a single row was expected but none was visible to this user.
  if (error.code === "PGRST116") {
    return new Error("This no longer exists, or you don't have access to it.");
  }

  // Refused by an access rule. Our own functions explain why instead.
  if (/row-level security|permission denied for/i.test(error.message)) {
    return new Error("You don't have permission to do that.");
  }

  return new Error(error.message);
}

/**
 * Extract a user-facing message from anything Supabase or LiveKit throws.
 *
 * PostgREST errors are plain objects rather than `Error` instances, and Edge
 * Function errors keep the server's real message in an unread `Response`.
 */
export async function getErrorMessage(
  error: unknown,
  fallback: string,
): Promise<string> {
  if (!error || typeof error !== "object") return fallback;

  const { context, message } = error as {
    context?: { json?: () => Promise<unknown> };
    message?: unknown;
  };

  if (typeof context?.json === "function") {
    try {
      const body = (await context.json()) as {
        error?: unknown;
        message?: unknown;
      } | null;
      const detail = body?.error ?? body?.message;

      if (typeof detail === "string" && detail) return detail;
    } catch {
      // Body was not JSON; use the generic message below.
    }
  }

  return typeof message === "string" && message
    ? toError({ ...error, message }).message
    : fallback;
}
