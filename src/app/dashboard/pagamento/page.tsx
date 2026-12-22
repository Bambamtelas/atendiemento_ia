"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, CreditCard, Loader2, QrCode, ShieldCheck } from "lucide-react";

export default function PagamentoPage() {
  const [statusData, setStatusData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pixData, setPixData] = useState<{
    paymentId: string;
    qrCodeBase64: string | null;
    qrCodeText: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  async function fetchStatus() {
    const res = await fetch("/api/auth/status");
    const data = await res.json();
    setStatusData(data);
    setLoading(false);
    return data;
  }

  useEffect(() => {
    fetchStatus().catch(() => setLoading(false));
  }, []);

  // Poll every 4s while Pix QR Code is displayed so activation updates automatically
  useEffect(() => {
    if (!pixData || statusData?.access?.activationStatus === "active") return;
    const interval = setInterval(() => {
      fetchStatus();
    }, 4000);
    return () => clearInterval(interval);
  }, [pixData, statusData?.access?.activationStatus]);

  async function handleGeneratePix() {
    setCreating(true);
    setError(null);
    const res = await fetch("/api/payments/create-preference", { method: "POST" });
    const data = await res.json();
    setCreating(false);

    if (!res.ok) {
      setError(data.error || "Erro ao gerar QR Code Pix.");
      return;
    }

    setPixData(data);
  }

  function handleCopy() {
    if (!pixData?.qrCodeText) return;
    navigator.clipboard.writeText(pixData.qrCodeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando informações de ativação...
      </div>
    );
  }

  const isActive = statusData?.access?.activationStatus === "active";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <CreditCard className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Ativação do Acesso</h1>
          <p className="text-sm text-slate-400">
            Estabelecimento: <strong>{statusData?.access?.tenantName}</strong>
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {isActive ? (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-8 text-center shadow-lg">
          <CheckCircle2 className="mx-auto mb-3 h-14 w-14 text-emerald-400" />
          <span className="inline-block rounded-full bg-emerald-500/20 px-4 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
            ACESSO VITALÍCIO ATIVADO
          </span>
          <h2 className="mt-3 text-2xl font-extrabold text-white">
            Painel Liberado Sem Interrupções
          </h2>
          <p className="mt-2 text-sm text-emerald-200/90">
            Seu pagamento foi confirmado e seu acesso vitalício está ativo para usar todas as
            funcionalidades do sistema e do agente de IA.
          </p>
        </div>
      ) : pixData ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-center shadow-xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <QrCode className="h-4 w-4" />
            Pix Gerado — Aguardando Pagamento
          </div>
          <h2 className="text-lg font-bold text-white">Escaneie o QR Code abaixo</h2>
          <p className="mt-1 text-xs text-slate-400">
            Assim que o pagamento for confirmado, seu acesso vitalício será liberado automaticamente.
          </p>

          {pixData.qrCodeBase64 && (
            <div className="mx-auto my-5 inline-block rounded-2xl bg-white p-4">
              <img
                src={`data:image/png;base64,${pixData.qrCodeBase64}`}
                alt="QR Code Pix"
                className="h-56 w-56"
              />
            </div>
          )}

          {pixData.qrCodeText && (
            <div className="mt-3 space-y-2 text-left">
              <p className="text-xs font-medium text-slate-400">Pix Copia e Cola:</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={pixData.qrCodeText}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300"
                />
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? "Copiado!" : "Copiar"}
                </button>
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            Verificando confirmação automaticamente...
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
          <div className="flex items-baseline justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-bold text-white">Ativação Vitalícia</h2>
              <p className="text-xs text-slate-400">
                Pagamento único via Pix com liberação automática na hora
              </p>
            </div>
            <p className="text-3xl font-extrabold text-emerald-400">R$ 69,90</p>
          </div>

          <ul className="my-5 space-y-2.5 text-sm text-slate-300">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Atendimento automático humanizado 24h no WhatsApp
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Agente de IA personalizado com seu prompt e catálogo
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Acesso vitalício sem mensalidades
            </li>
          </ul>

          <button
            onClick={handleGeneratePix}
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Gerando QR Code Pix...
              </>
            ) : (
              "ATIVAR MEU ACESSO AGORA — R$ 69,90"
            )}
          </button>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>QR Code Pix gerado com segurança pelo Mercado Pago.</span>
          </div>
        </div>
      )}
    </div>
  );
}
