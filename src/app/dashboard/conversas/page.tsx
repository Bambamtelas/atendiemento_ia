"use client";

import { useEffect, useState } from "react";
import { Bot, Loader2, MessageSquare, Pause, Play, UserCheck, XCircle } from "lucide-react";

export default function ConversasPage() {
  const [conversations, setConversations] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  async function loadConversations() {
    const res = await fetch("/api/client/conversations");
    const data = await res.json();
    setConversations(data.conversations || []);
    setLoading(false);
  }

  async function loadMessages(conv: any) {
    setSelected(conv);
    const res = await fetch(`/api/client/conversations?conversationId=${conv.id}`);
    const data = await res.json();
    setMessages(data.messages || []);
  }

  useEffect(() => {
    loadConversations();
  }, []);

  async function updateConversation(payload: Record<string, unknown>) {
    await fetch("/api/client/conversations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await loadConversations();
    if (selected) {
      setSelected({ ...selected, ...payload });
    }
  }

  const filtered = conversations.filter((c) => {
    const name = c.contacts?.name || "";
    const phone = c.contacts?.phone || "";
    return (
      name.toLowerCase().includes(search.toLowerCase()) ||
      phone.includes(search)
    );
  });

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando conversas...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <MessageSquare className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Central de Conversas</h1>
          <p className="text-sm text-slate-400">
            Acompanhe atendimentos da IA, pause ou assuma manualmente quando desejar.
          </p>
        </div>
      </div>

      <div className="grid h-[70vh] gap-4 lg:grid-cols-3">
        {/* Lista */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
          <div className="border-b border-slate-800 p-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar cliente ou telefone..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="flex-1 divide-y divide-slate-800/80 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">Nenhuma conversa encontrada.</p>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.id}
                  onClick={() => loadMessages(c)}
                  className={`w-full p-3.5 text-left transition hover:bg-slate-800/60 ${
                    selected?.id === c.id ? "bg-slate-800/80" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-white">
                      {c.contacts?.name || c.contacts?.phone || "Cliente"}
                    </p>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                      {c.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{c.contacts?.phone}</p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 lg:col-span-2">
          {!selected ? (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
              Selecione uma conversa para visualizar o histórico.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 p-4">
                <div>
                  <p className="text-sm font-bold text-white">
                    {selected.contacts?.name || selected.contacts?.phone}
                  </p>
                  <p className="text-xs text-slate-400">Status: {selected.status}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      updateConversation({
                        conversationId: selected.id,
                        ai_paused: !selected.ai_paused,
                        status: !selected.ai_paused ? "human_active" : "ai_active",
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    {selected.ai_paused ? (
                      <>
                        <Play className="h-3.5 w-3.5 text-emerald-400" /> Retomar IA
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5 text-amber-400" /> Pausar IA
                      </>
                    )}
                  </button>
                  <button
                    onClick={() =>
                      updateConversation({
                        conversationId: selected.id,
                        ai_paused: true,
                        status: "human_active",
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    <UserCheck className="h-3.5 w-3.5" /> Assumir
                  </button>
                  <button
                    onClick={() =>
                      updateConversation({
                        conversationId: selected.id,
                        status: "closed",
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/25"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Encerrar
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                      m.sender_type === "client"
                        ? "bg-slate-800 text-slate-100"
                        : "ml-auto bg-emerald-500/20 text-emerald-100"
                    }`}
                  >
                    <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                      {m.sender_type === "ai" && <Bot className="h-3 w-3 text-emerald-400" />}
                      {m.sender_type === "client"
                        ? "Cliente"
                        : m.sender_type === "ai"
                          ? "Agente IA"
                          : "Humano"}
                    </p>
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
