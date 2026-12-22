"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Bot,
  Clock,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  QrCode,
  Store,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Visão Geral", icon: LayoutDashboard },
  { href: "/dashboard/conversas", label: "Conversas", icon: MessageSquare },
  { href: "/dashboard/whatsapp", label: "Conectar WhatsApp", icon: QrCode },
  { href: "/dashboard/agente", label: "Meu Agente de IA", icon: Bot },
  { href: "/dashboard/estabelecimento", label: "Estabelecimento", icon: Store },
  { href: "/dashboard/horarios", label: "Horários", icon: Clock },
  { href: "/dashboard/conhecimento", label: "Base de Conhecimento", icon: BookOpen },
  { href: "/dashboard/pagamento", label: "Ativação / Pagamento", icon: CreditCard },
];

export function ClientSidebar({ tenantName }: { tenantName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900/70 lg:flex">
        <div className="border-b border-slate-800 p-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <img
              src="/brand-logo.png"
              alt="Seu Atendimento Automático"
              className="h-10 w-auto shrink-0 object-contain mix-blend-lighten"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">
                Seu Atendimento <span className="text-emerald-400">Automático</span>
              </p>
              <p className="truncate text-[11px] text-slate-400">{tenantName}</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-slate-800 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-slate-800 bg-slate-950/95 px-2 py-2 backdrop-blur-md lg:hidden">
        {navItems.slice(0, 5).map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium",
                active ? "text-emerald-400" : "text-slate-400"
              )}
            >
              <item.icon className="h-4 w-4" />
              <span className="max-w-[60px] truncate">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
