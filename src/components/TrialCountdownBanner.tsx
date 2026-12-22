"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Lock, Sparkles } from "lucide-react";

interface TrialCountdownBannerProps {
  reason: string;
  serverNow: string;
  trialExpiresAt: string | null;
  activationPrice?: number;
}

export function TrialCountdownBanner({
  reason,
  serverNow,
  trialExpiresAt,
  activationPrice = 69.9,
}: TrialCountdownBannerProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    if (!trialExpiresAt) return 0;
    return Math.max(0, new Date(trialExpiresAt).getTime() - new Date(serverNow).getTime());
  });

  useEffect(() => {
    if (reason !== "trial_active" || !trialExpiresAt) return;
    // Sync offset with server clock
    const serverOffset = new Date(serverNow).getTime() - Date.now();
    const target = new Date(trialExpiresAt).getTime();

    const timer = setInterval(() => {
      const currentServerNow = Date.now() + serverOffset;
      const diff = Math.max(0, target - currentServerNow);
      setRemainingMs(diff);
    }, 1000);

    return () => clearInterval(timer);
  }, [reason, serverNow, trialExpiresAt]);

  if (reason === "active") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
        <div className="flex items-center gap-2.5 text-emerald-300">
          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          <span className="font-bold">ACESSO VITALÍCIO ATIVADO</span>
          <span className="text-emerald-200/80">— Painel liberado para uso sem interrupções.</span>
        </div>
      </div>
    );
  }

  if (reason === "trial_active") {
    const totalSeconds = Math.floor(remainingMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const endDateFormatted = trialExpiresAt
      ? new Date(trialExpiresAt).toLocaleString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    return (
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="text-sm font-bold text-amber-300">SEU TESTE GRÁTIS ESTÁ ATIVO!</p>
            <p className="text-xs text-amber-100/90">
              Seu teste grátis termina em:{" "}
              <strong className="font-semibold text-white">
                {hours} horas, {minutes} minutos e {seconds} segundos
              </strong>{" "}
              (até {endDateFormatted}).
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/pagamento"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Ativar por R$ {activationPrice.toFixed(2).replace(".", ",")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="flex items-center gap-2.5 text-red-300">
        <Lock className="h-5 w-5 text-red-400" />
        <div>
          <p className="text-sm font-bold">SEU PERÍODO DE TESTE FOI ENCERRADO</p>
          <p className="text-xs text-red-200/80">
            Ative seu acesso para continuar usando o atendimento automático com IA.
          </p>
        </div>
      </div>
      <Link
        href="/dashboard/pagamento"
        className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
      >
        ATIVAR MEU ACESSO AGORA
      </Link>
    </div>
  );
}
