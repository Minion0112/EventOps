import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { createClient } from "npm:@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const jsonResponse = (
    body: Record<string, unknown>,
    status = 200
  ) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  try {
    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    // 1. Read the user's Supabase access token.
    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Missing authentication." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // 2. Create a user-scoped Supabase client.
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: authorization,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // 3. Verify the authenticated user.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: "Invalid session." }, 401);
    }

    // 4. Read the requested channel ID.
    const body = await req.json();
    const channelId = body.channelId;

    if (
      typeof channelId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(channelId)
    ) {
      return jsonResponse({ error: "Invalid channel ID." }, 400);
    }

    // 5. Verify that the channel exists and is active.
    const { data: channel, error: channelError } = await supabase
      .from("voice_channels")
      .select("id, organisation_id, is_active")
      .eq("id", channelId)
      .eq("is_active", true)
      .maybeSingle();

    if (channelError || !channel) {
      return jsonResponse(
        { error: "Channel not found or inactive." },
        404
      );
    }

    // 6. Verify organisation membership.
    const { data: membership, error: membershipError } = await supabase
      .from("organisation_members")
      .select("user_id")
      .eq("organisation_id", channel.organisation_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (membershipError || !membership) {
      return jsonResponse(
        { error: "You are not a member of this organisation." },
        403
      );
    }

    // 7. Read LiveKit credentials from server-side secrets.
    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");

    if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
      console.error("LiveKit environment variables are missing.");
      return jsonResponse(
        { error: "Voice service is not configured." },
        500
      );
    }

    // 8. Generate a short-lived LiveKit access token.
    const roomName = channel.id;

    const accessToken = new AccessToken(
      livekitApiKey,
      livekitApiSecret,
      {
        identity: user.id,
        ttl: "10m",
      }
    );

    accessToken.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
    });

    const token = await accessToken.toJwt();

    // 9. Return the token to the authenticated mobile client.
    return jsonResponse({
      token,
      serverUrl: livekitUrl,
      roomName,
      identity: user.id,
    });
  } catch (error) {
    console.error("Voice token generation failed:", error);

    return jsonResponse(
      { error: "Unable to generate voice access token." },
      500
    );
  }
});
