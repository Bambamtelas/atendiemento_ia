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
  const [ai, setAi] = useState({ provider: "openai", default_model: "gpt-4o-mini", secret: "", masked: "" });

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
            provider: aiInt.config?.provider || "openai",
            default_model: aiInt.config?.default_model || "gpt-4o-mini",
            secret: "",
            masked: aiInt.masked_secret || "",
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
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="text-base font-bold text-white">Provedor de Inteligência Artificial</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={ai.default_model}
            onChange={(e) => setAi({ ...ai, default_model: e.target.value })}
            placeholder="gpt-4o-mini"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <input
            type="password"
            value={ai.secret}
            onChange={(e) => setAi({ ...ai, secret: e.target.value })}
            placeholder={ai.masked ? `Salvo: ${ai.masked}` : "OpenAI API Key"}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          onClick={() =>
            saveIntegration("ai_provider", {
              environment: "production",
              is_enabled: true,
              config: { provider: ai.provider, default_model: ai.default_model },
              secret: ai.secret,
            })
          }
          className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
        >
          Salvar Provedor de IA
        </button>
      </div>
    </div>
  );
}
