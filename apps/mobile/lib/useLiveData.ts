import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

import { supabase } from "./supabase";

/**
 * Load data for a screen and keep it current: on focus, when the app returns to
 * the foreground, and whenever a row of `table` changes in the organisation.
 *
 * `load` must be memoised. A new `load` (such as after switching organisation)
 * clears the old data.
 */
export function useLiveData<T>(
  table: "events" | "tasks" | "announcements" | "emergencies",
  organisationId: string | undefined,
  load: () => Promise<T>,
) {
  const [state, setState] = useState<{
    load: () => Promise<T>;
    data?: T;
    error: string | null;
  }>({ load, error: null });
  const [refreshing, setRefreshing] = useState(false);

  // Only the latest request may update the screen.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;

    try {
      const data = await load();
      if (request === latest.current) setState({ load, data, error: null });
    } catch (err) {
      if (request !== latest.current) return;

      const error = err instanceof Error ? err.message : "Unable to load.";
      // Keep what is already shown, so a dropped connection does not blank it.
      setState((previous) => ({
        load,
        data: previous.load === load ? previous.data : undefined,
        error,
      }));
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (!organisationId) return;

      reload();

      const changes = supabase
        .channel(`${table}-${organisationId}-${Date.now()}-${Math.random()}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table,
            filter: `organisation_id=eq.${organisationId}`,
          },
          () => reload(),
        )
        .subscribe();

      // Changes are missed while the app is in the background.
      const appState = AppState.addEventListener("change", (next) => {
        if (next === "active") reload();
      });

      return () => {
        latest.current += 1;
        appState.remove();
        supabase.removeChannel(changes);
      };
    }, [table, organisationId, reload]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const isCurrent = state.load === load;

  return {
    data: isCurrent ? state.data : undefined,
    error: isCurrent ? state.error : null,
    reload,
    refreshing,
    refresh,
  };
}
