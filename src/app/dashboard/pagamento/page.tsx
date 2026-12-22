"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Loader2, ShieldCheck } from "lucide-react";

export default function PagamentoPage() {
  const [statusData, setStatusData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/status")
      .then((r) => r.json())
      .then((data) => {
        setStatusData(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function handlePay() {
    setCreating(true);
    setError(null);
    const res = await fetch("/api/payments/create-preference", { method: "POST" });
    const data = await res.json();
    setCreating(false);

    if (!res.ok) {
      setError(data.error || "Erro ao iniciar pagamento.");
      return;
    }

    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
    }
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
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-400" />
          <h2 className="text-xl font-bold text-white">ACESSO ATIVADO</h2>
          <p className="mt-2 text-sm text-emerald-200">
            Seu pagamento foi confirmado e todas as funcionalidades do sistema estão liberadas.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
          <div className="flex items-baseline justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-bold text-white">Ativação Definitiva</h2>
              <p className="text-xs text-slate-400">
                Liberação automática após confirmação do Mercado Pago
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
              Central de conversas e transferência para humano
            </li>
          </ul>

          <button
            onClick={handlePay}
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Gerando checkout Mercado Pago...
              </>
            ) : (
              "ATIVAR MEU ACESSO AGORA — R$ 69,90"
            )}
          </button>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Pagamento processado com segurança pelo Mercado Pago. Aguarde a confirmação do webhook.</span>
          </div>
        </div>
      )}
    </div>
  );
}
