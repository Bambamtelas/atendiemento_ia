import Link from "next/link";
import { redirect } from "next/navigation";
import { LayoutDashboard, Settings, Shield, Users } from "lucide-react";
import { requireMasterAdmin } from "@/lib/trial";
import { MasterLogoutButton } from "@/components/MasterLogoutButton";

export default async function MasterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const adminProfile = await requireMasterAdmin();
  if (!adminProfile) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900/90 lg:flex">
        <div className="border-b border-slate-800 p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">ADMINISTRAÇÃO</p>
              <p className="text-xs font-semibold text-indigo-400">MASTER</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          <Link
            href="/master"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <LayoutDashboard className="h-4 w-4 text-indigo-400" />
            Dashboard Master
          </Link>
          <Link
            href="/master/clientes"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <Users className="h-4 w-4 text-indigo-400" />
            Gerenciar Clientes
          </Link>
          <Link
            href="/master/configuracoes"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <Settings className="h-4 w-4 text-indigo-400" />
            Configurações da Plataforma
          </Link>
        </nav>

        <div className="border-t border-slate-800 p-4 text-xs text-slate-400">
          Logado como <strong className="text-white">{adminProfile.full_name}</strong>
          <MasterLogoutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/50 px-4 py-3 lg:hidden">
          <span className="text-sm font-bold text-indigo-400">ADMINISTRAÇÃO MASTER</span>
          <div className="flex items-center gap-3 text-xs">
            <Link href="/master" className="text-slate-300">Resumo</Link>
            <Link href="/master/clientes" className="text-slate-300">Clientes</Link>
            <Link href="/master/configuracoes" className="text-slate-300">Config</Link>
            <MasterLogoutButton compact />
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
