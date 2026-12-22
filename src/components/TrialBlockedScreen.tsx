import Link from "next/link";
import { Lock, ShieldAlert } from "lucide-react";

interface TrialBlockedScreenProps {
  reason: string;
  activationPrice?: number;
}

export function TrialBlockedScreen({
  reason,
  activationPrice = 69.9,
}: TrialBlockedScreenProps) {
  const isBlocked = reason === "blocked" || reason === "suspended";

  return (
    <div className="mx-auto my-10 max-w-xl rounded-3xl border border-slate-800 bg-slate-900/90 p-8 text-center shadow-2xl">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
        {isBlocked ? <ShieldAlert className="h-8 w-8" /> : <Lock className="h-8 w-8" />}
      </div>

      <h1 className="text-2xl font-extrabold text-white">
        {isBlocked
          ? "SUA CONTA ESTÁ TEMPORARIAMENTE BLOQUEADA"
          : "SEU PERÍODO DE TESTE FOI ENCERRADO"}
      </h1>

      <p className="mt-3 text-sm leading-relaxed text-slate-300">
        {isBlocked
          ? "Entre em contato com o suporte ou verifique a situação da sua assinatura."
          : "Seu período de 12 horas grátis terminou. Seus dados, prompts, contatos e históricos foram preservados com segurança. Para continuar utilizando o atendimento automático com IA, realize a ativação do seu acesso."}
      </p>

      {!isBlocked && (
        <>
          <div className="my-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              ATIVAÇÃO: R$ {activationPrice.toFixed(2).replace(".", ",")}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Pagamento único com liberação automática após confirmação no Mercado Pago.
            </p>
          </div>

          <Link
            href="/dashboard/pagamento"
            className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
          >
            ATIVAR MEU ACESSO AGORA
          </Link>
        </>
      )}
    </div>
  );
}
