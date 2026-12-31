// Disconnects someone from an organisation's voice channels after they have
// been removed from it. The database already stops them joining again; this
// ends a call they are still in.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { createClient } from "npm:@supabase/supabase-js@2";
import { RoomServiceClient } from "npm:livekit-server-sdk@2.21.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Missing authentication." }, 401);
    }

    // Every query below runs as the caller, so access rules still apply.
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: "Invalid session." }, 401);
    }

    const { organisationId, userId } = await req.json();
    if (
      typeof organisationId !== "string" || !UUID.test(organisationId) ||
      typeof userId !== "string" || !UUID.test(userId)
    ) {
      return jsonResponse({ error: "Invalid request." }, 400);
    }

    const { data: members, error: membersError } = await supabase
      .from("organisation_members")
      .select("user_id, role")
      .eq("organisation_id", organisationId)
      .in("user_id", [user.id, userId]);
    if (membersError) throw membersError;

    const caller = members.find((member) => member.user_id === user.id);
    if (caller?.role !== "owner" && caller?.role !== "admin") {
      return jsonResponse({ error: "You do not have permission." }, 403);
    }

    // Only for people already removed, so it cannot be used to cut off members.
    if (members.some((member) => member.user_id === userId.toLowerCase())) {
      return jsonResponse({ error: "This person is still a member." }, 409);
    }

    const { data: channels, error: channelsError } = await supabase
      .from("voice_channels")
      .select("id")
      .eq("organisation_id", organisationId);
    if (channelsError) throw channelsError;

    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");
    if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
      console.error("LiveKit environment variables are missing.");
      return jsonResponse({ error: "Voice service is not configured." }, 500);
    }

    const rooms = new RoomServiceClient(
      livekitUrl,
      livekitApiKey,
      livekitApiSecret,
    );
    // Also cancel voice tokens issued up to now, so an unexpired one cannot be
    // used to rejoin.
    const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000) + 1);

    // The room name is the channel ID, and the identity is the user ID.
    const results = await Promise.all(
      channels.map(async ({ id }) => {
        try {
          await rooms.removeParticipant(id, userId.toLowerCase(), {
            revokeTokenTs,
          });
          return "disconnected";
        } catch (error) {
          // Not in this channel, or nobody is.
          if ((error as { status?: number }).status === 404) return "absent";
          console.error("Voice disconnect failed:", error);
          return "failed";
        }
      }),
    );

    if (results.includes("failed")) {
      return jsonResponse({ error: "Unable to disconnect from voice." }, 502);
    }

    return jsonResponse({
      disconnected: results.includes("disconnected"),
    });
  } catch (error) {
    console.error("Voice disconnect failed:", error);
    return jsonResponse({ error: "Unable to disconnect from voice." }, 500);
  }
});
