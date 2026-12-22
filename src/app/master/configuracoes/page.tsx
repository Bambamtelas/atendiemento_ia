"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Settings } from "lucide-react";

export default function MasterConfiguracoesPage() {
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState<string | null>(null);

  const [pricing, setPricing] = useState({
    activation_price: 69.9,
    billing_model: "one_time",
    offer_title: "Ativação do Sistema",
  });
  const [trial, setTrial] = useState({
    default_hours: 12,
    allow_new_trials: true,
  });

  const [mp, setMp] = useState({ environment: "sandbox", public_key: "", secret: "", masked: "" });
  const [evo, setEvo] = useState({ base_url: "", secret: "", masked: "" });
  const [ai, setAi] = useState({
    provider: "gemini",
    gemini_model: "gemini-3.5-flash-lite",
    openai_model: "gpt-4o-mini",
    gemini_secret: "",
    openai_secret: "",
    gemini_masked: "",
    openai_masked: "",
    connection_status: "disconnected",
  });
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestMsg, setAiTestMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/master/settings")
      .then((r) => r.json())
      .then((data) => {
        const p = data.settings?.find((s: any) => s.key === "pricing")?.value;
        const t = data.settings?.find((s: any) => s.key === "trial")?.value;
        if (p) setPricing(p);
        if (t) setTrial(t);

        const mpInt = data.integrations?.find((i: any) => i.provider === "mercadopago");
        const evoInt = data.integrations?.find((i: any) => i.provider === "evolution_api");
        const aiInt = data.integrations?.find((i: any) => i.provider === "ai_provider");

        if (mpInt) {
          setMp({
            environment: mpInt.environment || "sandbox",
            public_key: mpInt.config?.public_key || "",
            secret: "",
            masked: mpInt.masked_secret || "",
          });
        }
        if (evoInt) {
          setEvo({
            base_url: evoInt.config?.base_url || "",
            secret: "",
            masked: evoInt.masked_secret || "",
          });
        }
        if (aiInt) {
          setAi({
            provider: aiInt.config?.provider || "gemini",
            gemini_model: aiInt.config?.gemini_model || "gemini-3.5-flash-lite",
            openai_model: aiInt.config?.openai_model || aiInt.config?.default_model || "gpt-4o-mini",
            gemini_secret: "",
            openai_secret: "",
            gemini_masked: aiInt.gemini_masked_secret || "",
            openai_masked: aiInt.openai_masked_secret || "",
            connection_status: aiInt.last_test_status || "disconnected",
          });
        }
        setLoading(false);
      });
  }, []);

  async function saveSetting(key: string, value: unknown) {
    setSaved(null);
    await fetch("/api/master/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "setting", key, value }),
    });
    setSaved(`Configuração "${key}" salva!`);
  }

  async function saveIntegration(provider: string, payload: Record<string, unknown>) {
    setSaved(null);
    await fetch("/api/master/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "integration", provider, ...payload }),
    });
    setSaved(`Integração "${provider}" salva com criptografia!`);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando configurações...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
          <Settings className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Configurações da Plataforma</h1>
          <p className="text-sm text-slate-400">
            Preços, período de teste, Mercado Pago, Evolution API e Provedor de IA.
          </p>
        </div>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {saved}
        </div>
      )}

      {/* Preços & Teste */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-base font-bold text-white">Preços e Modelo Comercial</h2>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Valor da Ativação (R$)</label>
            <input
              type="number"
              step="0.01"
              value={pricing.activation_price}
              onChange={(e) => setPricing({ ...pricing, activation_price: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            onClick={() => saveSetting("pricing", pricing)}
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
          >
            Salvar Preço
          </button>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-base font-bold text-white">Período de Teste Grátis</h2>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Horas gratuitas iniciais</label>
            <input
              type="number"
              value={trial.default_hours}
              onChange={(e) => setTrial({ ...trial, default_hours: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={trial.allow_new_trials}
              onChange={(e) => setTrial({ ...trial, allow_new_trials: e.target.checked })}
            />
            Permitir novos testes grátis
          </label>
          <button
            onClick={() => saveSetting("trial", trial)}
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
          >
            Salvar Teste
          </button>
        </div>
      </div>

      {/* Mercado Pago */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="text-base font-bold text-white">Mercado Pago (Credenciais Criptografadas)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={mp.environment}
            onChange={(e) => setMp({ ...mp, environment: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="sandbox">Sandbox (Teste)</option>
            <option value="production">Produção</option>
          </select>
          <input
            type="password"
            value={mp.secret}
            onChange={(e) => setMp({ ...mp, secret: e.target.value })}
            placeholder={mp.masked ? `Salvo: ${mp.masked}` : "Access Token do Mercado Pago"}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          onClick={() =>
            saveIntegration("mercadopago", {
              environment: mp.environment,
              is_enabled: true,
              config: { public_key: mp.public_key },
              secret: mp.secret,
            })
          }
          className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
        >
          Salvar Mercado Pago
        </button>
      </div>

      {/* Evolution API */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="text-base font-bold text-white">WhatsApp — Evolution API Global</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="url"
            value={evo.base_url}
            onChange={(e) => setEvo({ ...evo, base_url: e.target.value })}
            placeholder="https://api.seuservidor.com"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <input
            type="password"
            value={evo.secret}
            onChange={(e) => setEvo({ ...evo, secret: e.target.value })}
            placeholder={evo.masked ? `Salvo: ${evo.masked}` : "Global API Key"}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          onClick={() =>
            saveIntegration("evolution_api", {
              environment: "production",
              is_enabled: true,
              config: { base_url: evo.base_url },
              secret: evo.secret,
            })
          }
          className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
        >
          Salvar Evolution API
        </button>
      </div>

      {/* AI Provider */}
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Provedor de Inteligência Artificial</h2>
            <p className="text-xs text-slate-400">
              Escolha entre Google Gemini (nível gratuito) ou OpenAI. As chaves são mantidas independentes.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              ai.connection_status === "connected"
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                ai.connection_status === "connected" ? "bg-emerald-400" : "bg-slate-500"
              }`}
            />
            {ai.connection_status === "connected" ? "Conectado" : "Desconectado"}
          </span>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Provedor ativo</label>
          <select
            value={ai.provider}
            onChange={(e) => setAi({ ...ai, provider: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white sm:w-72"
          >
            <option value="gemini">Google Gemini (Principal)</option>
            <option value="openai">OpenAI (Alternativa)</option>
          </select>
        </div>

        {ai.provider === "gemini" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Modelo Gemini (Gratuito)</label>
              <select
                value={ai.gemini_model}
                onChange={(e) => setAi({ ...ai, gemini_model: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Recomendado)</option>
                <option value="gemini-3.5-flash">gemini-3.5-flash</option>
                <option value="gemini-3.0-flash">gemini-3.0-flash</option>
                <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Gemini API Key</label>
              <input
                type="password"
                value={ai.gemini_secret}
                onChange={(e) => setAi({ ...ai, gemini_secret: e.target.value })}
                placeholder={ai.gemini_masked ? `Salva: ${ai.gemini_masked}` : "Cole sua Gemini API Key"}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Modelo OpenAI</label>
              <input
                type="text"
                value={ai.openai_model}
                onChange={(e) => setAi({ ...ai, openai_model: e.target.value })}
                placeholder="gpt-4o-mini"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">OpenAI API Key</label>
              <input
                type="password"
                value={ai.openai_secret}
                onChange={(e) => setAi({ ...ai, openai_secret: e.target.value })}
                placeholder={ai.openai_masked ? `Salva: ${ai.openai_masked}` : "sk-..."}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        )}

        {aiTestMsg && (
          <div className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
            {aiTestMsg}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() =>
              saveIntegration("ai_provider", {
                environment: "production",
                is_enabled: true,
                config: {
                  provider: ai.provider,
                  gemini_model: ai.gemini_model,
                  openai_model: ai.openai_model,
                },
                gemini_secret: ai.gemini_secret,
                openai_secret: ai.openai_secret,
              })
            }
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
          >
            Salvar configuração
          </button>

          <button
            type="button"
            disabled={testingAi}
            onClick={async () => {
              setTestingAi(true);
              setAiTestMsg(null);
              try {
                const res = await fetch("/api/master/settings", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    provider: ai.provider,
                    model: ai.provider === "gemini" ? ai.gemini_model : ai.openai_model,
                    secret: ai.provider === "gemini" ? ai.gemini_secret : ai.openai_secret,
                  }),
                });
                const result = await res.json();
                setAi((prev) => ({
                  ...prev,
                  connection_status: result.connected ? "connected" : "disconnected",
                }));
                setAiTestMsg(result.message || "Teste finalizado.");
              } catch {
                setAiTestMsg("Erro de rede ou timeout ao testar conexão.");
              } finally {
                setTestingAi(false);
              }
            }}
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {testingAi ? "Testando..." : "Testar conexão"}
          </button>
        </div>
      </div>
    </div>
  );
}
