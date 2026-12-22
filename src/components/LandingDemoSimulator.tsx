"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, Loader2, Send, Sparkles, Store } from "lucide-react";

export function LandingDemoSimulator() {
  const [businessName, setBusinessName] = useState("Farmácia Saúde & Vida");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<{ role: "client" | "ai"; text: string }[]>([
    {
      role: "ai",
      text: "Olá! 😊 Seja bem-vindo(a)! Digite o nome do seu negócio acima e mande uma mensagem abaixo para testar como eu atendo seus clientes no WhatsApp.",
    },
  ]);

  async function sendMessage(textToSend?: string) {
    const msg = (textToSend ?? input).trim();
    if (!msg || !businessName.trim() || loading) return;

    setMessages((prev) => [...prev, { role: "client", text: msg }]);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/public/demo-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName.trim(),
          message: msg,
          history: messages.slice(-8),
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.reply || data.error || "Olá! Como posso ajudar?" },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Desculpe, tente novamente em instantes! 😊" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="px-4 pb-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl rounded-3xl border border-emerald-500/30 bg-slate-900/90 p-6 shadow-2xl sm:p-8">
        <div className="mb-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Simulação ao Vivo
          </span>
          <h2 className="mt-2 text-2xl font-bold text-white">
            Teste agora o atendimento automático para o seu negócio
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Coloque o nome da sua empresa abaixo e converse com a IA como se fosse um cliente no WhatsApp.
          </p>
        </div>

        <div className="mb-4">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Store className="h-3.5 w-3.5 text-emerald-400" />
            Nome do seu negócio
          </label>
          <input
            type="text"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Ex: Farmácia Saúde & Vida, Barbearia do João..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* Chat window */}
        <div className="h-64 space-y-2.5 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950 p-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed sm:text-sm ${
                m.role === "client"
                  ? "ml-auto bg-emerald-500 text-slate-950 font-medium"
                  : "bg-slate-800 text-slate-100"
              }`}
            >
              {m.role === "ai" && (
                <p className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-400">
                  <Bot className="h-3 w-3" /> {businessName || "Atendente IA"}
                </p>
              )}
              <p className="whitespace-pre-wrap">{m.text}</p>
            </div>
          ))}
          {loading && (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-800 px-3.5 py-2 text-xs text-slate-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              Digitando...
            </div>
          )}
        </div>

        {/* Quick suggestions */}
        <div className="mt-3 flex flex-wrap gap-2">
          {["Vocês estão abertos agora?", "Quais serviços vocês oferecem?", "Tem entrega?"].map(
            (q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-[11px] text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
              >
                {q}
              </button>
            )
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Digite uma mensagem como cliente..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Enviar
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link
            href="/cadastro"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 px-5 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            Gostou? Comece seu teste grátis de 12 horas agora →
          </Link>
        </div>
      </div>
    </section>
  );
}
