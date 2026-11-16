import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "../../../../utils/supabase/server";

export default async function DashboardPage() {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-[#090d12] p-10 text-white">
      <h1 className="text-3xl font-semibold">EventOps Dashboard</h1>

      <p className="mt-4 text-gray-400">Successfully authenticated.</p>

      <p className="mt-2">Email: {user.email}</p>

      <form action="/auth/signout" method="POST">
        <button
          type="submit"
          className="mt-8 rounded-lg bg-red-500 px-5 py-3 text-white">
          Sign out
        </button>
      </form>
    </main>
  );
}
