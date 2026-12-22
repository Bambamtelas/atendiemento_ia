import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  Clock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { LandingDemoSimulator } from "@/components/LandingDemoSimulator";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img
              src="/brand-logo.png"
              alt="Seu Atendimento Automático"
              className="h-16 w-auto object-contain mix-blend-lighten"
            />
            <span className="text-base font-bold tracking-tight text-white sm:text-lg">
              Seu Atendimento <span className="text-emerald-400">Automático</span>
            </span>
          </div>
          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              COMEÇAR MEU TESTE GRÁTIS
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-4 pb-20 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-500/15 via-slate-950 to-slate-950" />
        <div className="relative mx-auto max-w-5xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Atendimento Humanizado com Inteligência Artificial no WhatsApp
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Seu negócio atendendo clientes no WhatsApp{" "}
            <span className="text-emerald-400">24 horas por dia</span>, de forma
            natural e humanizada.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-300">
            Ideal para clínicas, salões, barbearias, restaurantes, lojas, oficinas,
            imobiliárias e prestadores de serviços. Configure seu agente em minutos,
            conecte seu WhatsApp e teste grátis por 12 horas.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/cadastro"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-8 py-4 text-base font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:bg-emerald-400 sm:w-auto"
            >
              <Zap className="h-5 w-5" />
              COMEÇAR MEU TESTE GRÁTIS
            </Link>
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center rounded-xl border border-slate-700 bg-slate-900/70 px-8 py-4 text-base font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 sm:w-auto"
            >
              Já tenho conta
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-slate-400">
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-emerald-400" />
              12 horas grátis para testar tudo
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Ativação única de R$ 69,90 após o teste
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Sem menus numéricos robóticos
            </span>
          </div>
        </div>
      </section>

      {/* Live Demo Simulator */}
      <LandingDemoSimulator />

      {/* Features */}
      <section className="border-t border-slate-800/80 bg-slate-900/40 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-white">
              Tudo o que seu estabelecimento precisa
            </h2>
            <p className="mt-3 text-slate-400">
              Um atendente inteligente que conhece seus produtos, horários e regras.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: MessageSquare,
                title: "Conversa Natural e Humanizada",
                desc: "Esqueça 'Digite 1 para...'. A IA entende linguagem natural, erros de digitação e mantém o contexto da conversa.",
              },
              {
                icon: Store,
                title: "100% Personalizado para seu Negócio",
                desc: "Cadastre serviços, produtos, preços, horários de funcionamento e um prompt exclusivo com a identidade da sua empresa.",
              },
              {
                icon: Bot,
                title: "Conexão Exclusiva do WhatsApp",
                desc: "Conecte seu número via QR Code em segundos. Cada empresa possui sua instância isolada e segura.",
              },
              {
                icon: Clock,
                title: "Atendimento 24h ou por Horário",
                desc: "Configure horários por dia da semana, feriados ou modo 24h. Fora do expediente, a IA faz o pré-atendimento.",
              },
              {
                icon: ShieldCheck,
                title: "Transferência para Humano",
                desc: "Assuma qualquer conversa com um clique ou deixe a IA transferir automaticamente quando necessário.",
              },
              {
                icon: Zap,
                title: "Teste Grátis de 12 Horas",
                desc: "Cadastre-se, configure seu agente, conecte seu WhatsApp e veja funcionando na prática antes de ativar.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 transition hover:border-emerald-500/40"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-14 text-center">
            <Link
              href="/cadastro"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-8 py-4 text-base font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              COMEÇAR MEU TESTE GRÁTIS
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-8 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} Seu Atendimento Automático — Atendimento Humanizado com IA pelo WhatsApp.
      </footer>
    </div>
  );
}
