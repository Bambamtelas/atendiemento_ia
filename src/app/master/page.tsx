"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Loader2,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import { formatBRL } from "@/lib/utils";

export default function MasterDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/master/overview")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando Dashboard Master...
      </div>
    );
  }

  const m = data?.metrics || {};
  const conversionRate =
    m.totalEstablishments > 0
      ? ((m.activated / m.totalEstablishments) * 100).toFixed(1)
      : "0.0";

  const cards = [
    { label: "Total de Usuários", value: m.totalUsers ?? 0, icon: Users },
    { label: "Estabelecimentos", value: m.totalEstablishments ?? 0, icon: Users },
    { label: "Em Período de Teste", value: m.inTrial ?? 0, icon: Clock },
    { label: "Teste Encerrado", value: m.expired ?? 0, icon: ShieldAlert },
    { label: "Clientes Ativados", value: m.activated ?? 0, icon: CheckCircle2 },
    { label: "Receita Acumulada", value: formatBRL(m.totalRevenue ?? 0), icon: DollarSign },
    { label: "Pagamentos Aprovados", value: m.approvedPaymentsCount ?? 0, icon: CheckCircle2 },
    { label: "Conversão Teste → Pago", value: `${conversionRate}%`, icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard Master</h1>
        <p className="text-sm text-slate-400">
          Visão geral de cadastros, testes de 12h, ativações e receita da plataforma.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{c.label}</span>
              <c.icon className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="mb-4 text-base font-bold text-white">Cadastros Recentes</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="pb-2">Estabelecimento</th>
                <th className="pb-2">Responsável</th>
                <th className="pb-2">E-mail</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Cadastro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.recentClients || []).map((c: any) => (
                <tr key={c.id}>
                  <td className="py-2.5 font-semibold text-white">{c.name}</td>
                  <td className="py-2.5 text-slate-300">{c.owner_name}</td>
                  <td className="py-2.5 text-slate-400">{c.email}</td>
                  <td className="py-2.5">
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                      {c.account_status}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-400">
                    {new Date(c.created_at).toLocaleDateString("pt-BR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
