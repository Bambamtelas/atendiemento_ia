"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, QrCode, RefreshCw, Send, Unplug } from "lucide-react";

export default function WhatsAppPage() {
  const [instance, setInstance] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testPhone, setTestPhone] = useState("");
  const [testMsg, setTestMsg] = useState("Olá! Mensagem de teste do AtendeIA.");

  async function loadInstance() {
    const res = await fetch("/api/whatsapp/instance");
    const data = await res.json();
    setInstance(data.instance || null);
    setLoading(false);
  }

  useEffect(() => {
    loadInstance();
  }, []);

  // Auto-poll Evolution API status every 3s while connecting so QR Code closes automatically
  useEffect(() => {
    if (instance?.status !== "connecting") return;
    const interval = setInterval(async () => {
      const res = await fetch("/api/whatsapp/instance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status" }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.status === "connected") {
        await loadInstance();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [instance?.status]);

  async function runAction(action: string, extra?: Record<string, string>) {
    setActionLoading(true);
    setError(null);
    const res = await fetch("/api/whatsapp/instance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await res.json();
    setActionLoading(false);
    if (!res.ok) {
      setError(data.error || "Erro ao comunicar com Evolution API.");
      return;
    }
    await loadInstance();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando conexão WhatsApp...
      </div>
    );
  }

  const isConnected = instance?.status === "connected";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <QrCode className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Conectar WhatsApp</h1>
          <p className="text-sm text-slate-400">
            Instância exclusiva e isolada para o seu estabelecimento via Evolution API.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase text-slate-400">Status da Conexão</p>
            <p className="mt-1 flex items-center gap-2 text-lg font-bold text-white">
              <span
                className={`h-3 w-3 rounded-full ${
                  isConnected
                    ? "animate-pulse bg-emerald-400 shadow-[0_0_8px_#34d399]"
                    : instance?.status === "connecting"
                      ? "animate-pulse bg-amber-400"
                      : "bg-red-500"
                }`}
              />
              {isConnected
                ? "Conectado"
                : instance?.status === "connecting"
                  ? "Aguardando leitura do QR Code"
                  : "Desconectado"}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Bolinha <span className="font-semibold text-emerald-400">verde piscando</span> = Conectado • Bolinha{" "}
              <span className="font-semibold text-red-400">vermelha</span> = Desconectado
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!isConnected && (
              <button
                onClick={() => runAction("connect")}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                Gerar QR Code
              </button>
            )}
            <button
              onClick={() => runAction("status")}
              disabled={actionLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" />
              Verificar Status
            </button>
            {isConnected && (
              <button
                onClick={() => runAction("disconnect")}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-red-500/15 px-4 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/25"
              >
                <Unplug className="h-4 w-4" />
                Desconectar
              </button>
            )}
          </div>
        </div>

        {instance?.qr_code && !isConnected && (
          <div className="mt-6 flex flex-col items-center rounded-2xl border border-slate-800 bg-white p-6">
            <img src={instance.qr_code} alt="QR Code WhatsApp" className="h-56 w-56" />
            <p className="mt-3 text-xs font-medium text-slate-700">
              Abra o WhatsApp no celular → Aparelhos conectados → Conectar um aparelho
            </p>
          </div>
        )}

        {isConnected && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Seu WhatsApp está conectado e pronto para atender automaticamente!
          </div>
        )}
      </div>

      {isConnected && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <h2 className="text-base font-bold text-white">Testar Envio</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="5511999999999"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              value={testMsg}
              onChange={(e) => setTestMsg(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white sm:col-span-2"
            />
          </div>
          <button
            onClick={() => runAction("test_send", { phone: testPhone, message: testMsg })}
            disabled={actionLoading || !testPhone}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
          >
            <Send className="h-4 w-4" /> Enviar Teste
          </button>
        </div>
      )}
    </div>
  );
}
