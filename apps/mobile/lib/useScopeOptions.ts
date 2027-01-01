import { useEffect, useState } from "react";

import { useOrganisation } from "../context/OrganisationContext";
import { getDepartments } from "./department";
import { getOrganisationEvents } from "./event";
import { getMyScope, type MyScope } from "./scope";

export interface ScopeOption {
  value: string;
  label: string;
}

export interface ScopeOptions {
  scope: MyScope;
  departments: ScopeOption[];
  events: ScopeOption[];
  /** User IDs by department ID, for every department. */
  departmentMembers: Record<string, string[]>;
}

/** Departments and open events the current user may manage, for form pickers. */
export function useScopeOptions() {
  const { activeOrganisation } = useOrganisation();
  const [options, setOptions] = useState<ScopeOptions | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrganisation) return;
    let cancelled = false;

    Promise.all([
      getMyScope(activeOrganisation),
      getDepartments(activeOrganisation.id),
      getOrganisationEvents(activeOrganisation.id),
    ])
      .then(([scope, departments, events]) => {
        if (cancelled) return;

        setOptions({
          scope,
          departments: departments
            .filter(
              ({ id }) => scope.isAdmin || scope.departmentIds.includes(id),
            )
            .map(({ id, name }) => ({ value: id, label: name })),
          events: events
            .filter(
              ({ id, status }) =>
                status !== "completed" &&
                status !== "cancelled" &&
                (scope.isAdmin || scope.eventIds.includes(id)),
            )
            .map(({ id, name }) => ({ value: id, label: name })),
          departmentMembers: Object.fromEntries(
            departments.map(({ id, memberIds }) => [id, memberIds]),
          ),
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeOrganisation]);

  return { options, error };
}
