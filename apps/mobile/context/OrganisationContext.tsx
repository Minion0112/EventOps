import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";
import { getMyOrganisations, Organisation } from "../lib/organisation";

const STORAGE_KEY = "eventops_active_organisation";

interface OrganisationContextType {
  organisations: Organisation[];
  activeOrganisation: Organisation | null;
  loading: boolean;
  error: string | null;
  refreshOrganisations: () => Promise<void>;
  selectOrganisation: (id: string) => Promise<void>;
}

const OrganisationContext = createContext<OrganisationContextType | undefined>(
  undefined,
);

export function OrganisationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [activeOrganisation, setActiveOrganisation] =
    useState<Organisation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Only the latest refresh may update state; sign-out also invalidates it.
  const latestRefresh = useRef(0);
  const hasLoaded = useRef(false);

  const refreshOrganisations = useCallback(async () => {
    const refresh = ++latestRefresh.current;
    const isStale = () => refresh !== latestRefresh.current;

    setLoading(true);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      // Signed out: stay in the loading state until SIGNED_IN refreshes this.
      if (!session || isStale()) return;
      hasLoaded.current = true;

      const fetchedOrganisations = await getMyOrganisations();
      if (isStale()) return;

      setOrganisations(fetchedOrganisations);

      const savedId = await AsyncStorage.getItem(STORAGE_KEY);
      if (isStale()) return;

      const savedOrganisation = fetchedOrganisations.find(
        (organisation) => organisation.id === savedId,
      );

      if (savedOrganisation) {
        setActiveOrganisation(savedOrganisation);
      } else {
        setActiveOrganisation(null);
        await AsyncStorage.removeItem(STORAGE_KEY);
      }

      if (!isStale()) setLoading(false);
    } catch (err) {
      if (isStale()) return;

      const message =
        err instanceof Error ? err.message : "Unable to load organisations.";

      // Keep what is already loaded, so a dropped connection does not throw
      // the user out of their workspace.
      setError(message);
      setLoading(false);
    }
  }, []);

  const selectOrganisation = useCallback(
    async (id: string) => {
      let selected = organisations.find(
        (organisation) => organisation.id === id,
      );

      // The organisation list may not have updated yet after creation.
      // Fetch the latest list if the requested organisation isn't in state.
      if (!selected) {
        const latestOrganisations = await getMyOrganisations();

        setOrganisations(latestOrganisations);

        selected = latestOrganisations.find(
          (organisation) => organisation.id === id,
        );
      }

      if (!selected) {
        throw new Error("Organisation not found.");
      }

      await AsyncStorage.setItem(STORAGE_KEY, id);
      setActiveOrganisation(selected);
    },
    [organisations],
  );

  useEffect(() => {
    refreshOrganisations();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        latestRefresh.current += 1;
        hasLoaded.current = false;
        setOrganisations([]);
        setActiveOrganisation(null);
        setError(null);
        setLoading(true);

        AsyncStorage.removeItem(STORAGE_KEY);
      }

      // An expired session opened offline only becomes usable on a later
      // token refresh, with no SIGNED_IN event.
      if (
        event === "SIGNED_IN" ||
        (event === "TOKEN_REFRESHED" && !hasLoaded.current)
      ) {
        refreshOrganisations();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshOrganisations]);

  return (
    <OrganisationContext.Provider
      value={{
        organisations,
        activeOrganisation,
        loading,
        error,
        refreshOrganisations,
        selectOrganisation,
      }}>
      {children}
    </OrganisationContext.Provider>
  );
}

export function useOrganisation() {
  const context = useContext(OrganisationContext);

  if (!context) {
    throw new Error(
      "useOrganisation must be used inside OrganisationProvider.",
    );
  }

  return context;
}
