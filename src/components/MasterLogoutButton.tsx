"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function MasterLogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (compact) {
    return (
      <button
        onClick={handleLogout}
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-300 hover:bg-slate-800"
      >
        <LogOut className="h-3.5 w-3.5" />
        Sair
      </button>
    );
  }

  return (
    <button
      onClick={handleLogout}
      className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-red-300"
    >
      <LogOut className="h-4 w-4" />
      Sair
    </button>
  );
}
