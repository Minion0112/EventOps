import { toError } from "./errors";
import { supabase } from "./supabase";
import type { UserProfile } from "@event-ops/shared";

interface DatabaseProfile {
  id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

function mapProfile(profile: DatabaseProfile): UserProfile {
  return {
    id: profile.id,
    fullName: profile.full_name,
    email: profile.email,
    avatarUrl: profile.avatar_url,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
}

export async function getMyProfile(): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw toError(authError);
  if (!user) throw new Error("You must be signed in to view your profile.");

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) throw toError(error);

  return mapProfile(data as DatabaseProfile);
}

export async function updateMyProfile(
  updates: Pick<UserProfile, "fullName" | "avatarUrl">,
): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw toError(authError);
  if (!user) throw new Error("You must be signed in to update your profile.");

  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: updates.fullName,
      avatar_url: updates.avatarUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) throw toError(error);

  return mapProfile(data as DatabaseProfile);
}
