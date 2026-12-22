"use client";

import { useEffect, useState } from "react";
import { Ban, CheckCircle2, Clock, Eye, Loader2, Search, Trash2 } from "lucide-react";

export default function MasterClientesPage() {
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedClient, setSelectedClient] = useState<any | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  async function loadClients() {
    setLoading(true);
    const res = await fetch(
      `/api/master/clients?search=${encodeURIComponent(search)}&filter=${filter}`
    );
    const data = await res.json();
    setClients(data.clients || []);
    setLoading(false);
  }

  useEffect(() => {
    loadClients();
  }, [filter]);

  async function runAction(action: string, tenantId: string, extra?: Record<string, unknown>) {
    const res = await fetch("/api/master/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, tenantId, ...extra }),
    });
    if (res.ok) {
      setActionMsg("Ação executada com sucesso.");
      loadClients();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Gerenciamento de Clientes</h1>
        <p className="text-sm text-slate-400">
          Pesquise, filtre, estenda testes de 12h, ative manualmente ou bloqueie contas.
        </p>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-3 text-sm text-indigo-300">
          {actionMsg}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadClients()}
              placeholder="Buscar por nome, estabelecimento, e-mail ou WhatsApp..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white"
            />
          </div>
          <button
            onClick={loadClients}
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
          >
            Buscar
          </button>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
        >
          <option value="all">Todos</option>
          <option value="trial">Em teste</option>
          <option value="expired">Teste expirado</option>
          <option value="awaiting_payment">Aguardando pagamento</option>
          <option value="active">Ativos</option>
          <option value="blocked">Bloqueados</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando clientes...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="p-3">Estabelecimento</th>
                <th className="p-3">Responsável</th>
                <th className="p-3">WhatsApp</th>
                <th className="p-3">Status Conta</th>
                <th className="p-3">Pagamento</th>
                <th className="p-3">Fim do Teste</th>
                <th className="p-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {clients.map((c) => (
                <tr key={c.id} className="hover:bg-slate-800/30">
                  <td className="p-3 font-semibold text-white">{c.name}</td>
                  <td className="p-3 text-slate-300">
                    {c.owner_name}
                    <br />
                    <span className="text-[10px] text-slate-500">{c.email}</span>
                  </td>
                  <td className="p-3 text-slate-300">{c.whatsapp}</td>
                  <td className="p-3">
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-300">
                      {c.account_status}
                    </span>
                  </td>
                  <td className="p-3 text-slate-300">{c.payment_status}</td>
                  <td className="p-3 text-slate-400">
                    {c.trial_expires_at
                      ? new Date(c.trial_expires_at).toLocaleString("pt-BR")
                      : "-"}
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        title="Visualizar cadastro"
                        onClick={() => setSelectedClient(c)}
                        className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Adicionar +24h de teste"
                        onClick={() => {
                          const hrs = prompt("Quantas horas adicionais de teste? (ex: 12, 24, 72)", "24");
                          if (hrs) runAction("extend_trial", c.id, { hours: Number(hrs) });
                        }}
                        className="rounded-lg bg-amber-500/15 p-1.5 text-amber-300 hover:bg-amber-500/25"
                      >
                        <Clock className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Ativar cliente manualmente"
                        onClick={() => {
                          if (confirm(`Ativar manualmente "${c.name}"?`)) {
                            const reason = prompt("Motivo da ativação manual:", "Liberação administrativa") || "";
                            runAction("activate_manual", c.id, { reason });
                          }
                        }}
                        className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Bloquear cliente"
                        onClick={() => {
                          if (confirm(`Bloquear "${c.name}"?`)) {
                            runAction("block", c.id, { reason: "Bloqueado pelo administrador" });
                          }
                        }}
                        className="rounded-lg bg-red-500/15 p-1.5 text-red-300 hover:bg-red-500/25"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Excluir cliente (seguro)"
                        onClick={() => {
                          if (
                            confirm(
                              `ATENÇÃO: Ação destrutiva! Deseja excluir "${c.name}" (${c.owner_name})? Registros financeiros e auditoria serão preservados.`
                            )
                          ) {
                            runAction("delete_safe", c.id, { reason: "Exclusão administrativa" });
                          }
                        }}
                        className="rounded-lg bg-slate-800 p-1.5 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h3 className="text-lg font-bold text-white">{selectedClient.name}</h3>
            <div className="mt-3 space-y-1.5 text-xs text-slate-300">
              <p><strong>Responsável:</strong> {selectedClient.owner_name}</p>
              <p><strong>E-mail:</strong> {selectedClient.email}</p>
              <p><strong>WhatsApp:</strong> {selectedClient.whatsapp}</p>
              <p><strong>Status Conta:</strong> {selectedClient.account_status}</p>
              <p><strong>Ativação:</strong> {selectedClient.activation_status} ({selectedClient.activation_type || "-"})</p>
              <p><strong>Pagamento:</strong> {selectedClient.payment_status}</p>
              <p><strong>Início Teste:</strong> {new Date(selectedClient.trial_started_at).toLocaleString("pt-BR")}</p>
              <p><strong>Fim Teste:</strong> {new Date(selectedClient.trial_expires_at).toLocaleString("pt-BR")}</p>
            </div>
            <button
              onClick={() => setSelectedClient(null)}
              className="mt-5 w-full rounded-xl bg-slate-800 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
