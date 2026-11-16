"use client";

import { useState } from "react";
import { createClient } from "../../../../utils/supabase/client";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function signInWithGoogle() {
    setLoading(true);
    setError("");

    const supabase = createClient();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#090d12] text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111820] p-8">
        <h1 className="mb-2 text-3xl font-semibold">EventOps</h1>

        <p className="mb-8 text-gray-400">
          Sign in to manage your events and operations.
        </p>

        <button
          onClick={signInWithGoogle}
          disabled={loading}
          className="w-full rounded-lg bg-white px-4 py-3 font-medium text-black transition hover:bg-gray-200 disabled:opacity-50">
          {loading ? "Redirecting..." : "Continue with Google"}
        </button>

        {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      </div>
    </main>
  );
}
