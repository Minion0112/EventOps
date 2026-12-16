import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

  const refreshOrganisations = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const fetchedOrganisations = await getMyOrganisations();

      setOrganisations(fetchedOrganisations);

      const savedId = await AsyncStorage.getItem(STORAGE_KEY);

      const savedOrganisation = fetchedOrganisations.find(
        (organisation) => organisation.id === savedId,
      );

      if (savedOrganisation) {
        setActiveOrganisation(savedOrganisation);
      } else {
        setActiveOrganisation(null);
        await AsyncStorage.removeItem(STORAGE_KEY);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load organisations.";

      setError(message);
      setOrganisations([]);
      setActiveOrganisation(null);
    } finally {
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
        setOrganisations([]);
        setActiveOrganisation(null);
        setError(null);
        setLoading(false);

        AsyncStorage.removeItem(STORAGE_KEY);
      }

      if (event === "SIGNED_IN") {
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
