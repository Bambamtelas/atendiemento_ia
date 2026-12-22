"use client";

import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Loader2, Send, Sparkles } from "lucide-react";

export default function AgenteIAPage() {
  const [form, setForm] = useState({
    agent_name: "",
    personality: "",
    tone: "",
    formality: "",
    objective: "",
    info_to_collect: "",
    rules: "",
    restrictions: "",
    handoff_situations: "",
    is_active: true,
    custom_prompt: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Test chat
  const [testMessage, setTestMessage] = useState("");
  const [testing, setTesting] = useState(false);
  const [testReply, setTestReply] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/client/agent")
      .then((r) => r.json())
      .then((data) => {
        if (data.agent) {
          setForm({
            agent_name: data.agent.agent_name || "",
            personality: data.agent.personality || "",
            tone: data.agent.tone || "",
            formality: data.agent.formality || "",
            objective: data.agent.objective || "",
            info_to_collect: data.agent.info_to_collect || "",
            rules: data.agent.rules || "",
            restrictions: data.agent.restrictions || "",
            handoff_situations: data.agent.handoff_situations || "",
            is_active: Boolean(data.agent.is_active),
            custom_prompt: data.customPrompt || "",
          });
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    await fetch("/api/client/agent", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    setSaved(true);
  }

  async function handleTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testMessage.trim()) return;
    setTesting(true);
    setTestReply(null);
    const res = await fetch("/api/client/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: testMessage }),
    });
    const data = await res.json();
    setTestReply(data.reply || data.error || "Sem resposta.");
    setTesting(false);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando agente de IA...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <Bot className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Meu Agente de IA</h1>
          <p className="text-sm text-slate-400">
            Personalize a identidade, regras e o prompt do seu atendente virtual.
          </p>
        </div>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> Configurações do agente salvas!
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
      >
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <label className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <Sparkles className="h-4 w-4" />
            PROMPT PERSONALIZADO DO MEU AGENTE
          </label>
          <textarea
            rows={5}
            value={form.custom_prompt}
            onChange={(e) => setForm({ ...form, custom_prompt: e.target.value })}
            placeholder="Ex: Você é a atendente virtual da Clínica Saúde Mais. Seu nome é Ana..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Nome do atendente virtual
            </label>
            <input
              type="text"
              value={form.agent_name}
              onChange={(e) => setForm({ ...form, agent_name: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Personalidade
            </label>
            <input
              type="text"
              value={form.personality}
              onChange={(e) => setForm({ ...form, personality: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Tom de comunicação
            </label>
            <input
              type="text"
              value={form.tone}
              onChange={(e) => setForm({ ...form, tone: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Formalidade</label>
            <input
              type="text"
              value={form.formality}
              onChange={(e) => setForm({ ...form, formality: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Objetivo do atendimento
          </label>
          <input
            type="text"
            value={form.objective}
            onChange={(e) => setForm({ ...form, objective: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Situações de transferência para humano
          </label>
          <textarea
            rows={2}
            value={form.handoff_situations}
            onChange={(e) => setForm({ ...form, handoff_situations: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar Agente de IA
        </button>
      </form>

      {/* Live Test */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="text-lg font-bold text-white">Testar Agente de IA</h2>
        <p className="mt-1 text-xs text-slate-400">
          Simule uma mensagem de cliente para verificar como seu agente responde.
        </p>
        <form onSubmit={handleTest} className="mt-4 flex gap-2">
          <input
            type="text"
            value={testMessage}
            onChange={(e) => setTestMessage(e.target.value)}
            placeholder="Ex: Olá, qual o horário de funcionamento hoje?"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
          <button
            type="submit"
            disabled={testing}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Testar
          </button>
        </form>
        {testReply && (
          <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm text-slate-200">
            <p className="mb-1 text-xs font-semibold text-emerald-400">Resposta da IA:</p>
            <p className="whitespace-pre-wrap">{testReply}</p>
          </div>
        )}
      </div>
    </div>
  );
}
