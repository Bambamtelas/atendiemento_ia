import Link from "next/link";
import {
  Bot,
  Clock,
  MessageSquare,
  QrCode,
  Send,
  Store,
  UserCheck,
  Users,
} from "lucide-react";
import { getAuthenticatedProfile, getTenantAccessStatus } from "@/lib/trial";
import { createAdminClient } from "@/lib/supabase/server";
import { TrialBlockedScreen } from "@/components/TrialBlockedScreen";

export default async function DashboardPage() {
  const profile = await getAuthenticatedProfile();
  if (!profile?.tenant_id) return null;

  const access = await getTenantAccessStatus(profile.tenant_id);
  const admin = createAdminClient();

  const { data: pricingRow } = await admin
    .from("platform_settings")
    .select("value")
    .eq("key", "pricing")
    .maybeSingle();
  const activationPrice = Number(pricingRow?.value?.activation_price ?? 69.9);

  if (!access.allowed) {
    return <TrialBlockedScreen reason={access.reason} activationPrice={activationPrice} />;
  }

  const tenantId = profile.tenant_id;

  const [
    { count: totalConversations },
    { count: activeConversations },
    { count: totalContacts },
    { count: receivedMessages },
    { count: aiMessages },
    { count: handoffsCount },
    { data: whatsapp },
    { data: tenant },
  ] = await Promise.all([
    admin.from("conversations").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
    admin
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .in("status", ["ai_active", "waiting_human", "human_active"]),
    admin.from("contacts").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
    admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("sender_type", "client"),
    admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("sender_type", "ai"),
    admin.from("human_handoffs").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
    admin.from("whatsapp_instances").select("status, phone_number").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("tenants").select("onboarding_completed, category").eq("id", tenantId).single(),
  ]);

  const stats = [
    { label: "Total de Conversas", value: totalConversations ?? 0, icon: MessageSquare },
    { label: "Em Andamento", value: activeConversations ?? 0, icon: Clock },
    { label: "Clientes Atendidos", value: totalContacts ?? 0, icon: Users },
    { label: "Mensagens Recebidas", value: receivedMessages ?? 0, icon: Send },
    { label: "Respostas da IA", value: aiMessages ?? 0, icon: Bot },
    { label: "Transferidos p/ Humano", value: handoffsCount ?? 0, icon: UserCheck },
  ];

  const waConnected = whatsapp?.status === "connected";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Painel de Atendimento</h1>
          <p className="text-sm text-slate-400">
            Acompanhe o desempenho do seu agente de IA no WhatsApp.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              waConnected ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          <span className="text-slate-300">
            WhatsApp: <strong>{waConnected ? "Conectado" : "Desconectado"}</strong>
          </span>
        </div>
      </div>

      {/* Onboarding Alert */}
      {!tenant?.onboarding_completed && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
          <h2 className="text-lg font-bold text-emerald-300">
            Vamos configurar seu negócio?
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Complete os dados do seu estabelecimento, personalize o prompt do seu agente
            e conecte seu WhatsApp para começar os atendimentos automáticos.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/dashboard/estabelecimento"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Store className="h-4 w-4" />
              1. Configurar Estabelecimento
            </Link>
            <Link
              href="/dashboard/agente"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Bot className="h-4 w-4" />
              2. Personalizar Agente de IA
            </Link>
            <Link
              href="/dashboard/whatsapp"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <QrCode className="h-4 w-4" />
              3. Conectar WhatsApp
            </Link>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{item.label}</span>
              <item.icon className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
