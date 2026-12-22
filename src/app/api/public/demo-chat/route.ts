import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { parseAISecrets } from "@/lib/ai-engine";

const demoRateLimit = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const now = Date.now();
    const record = demoRateLimit.get(ip);
    if (record && record.resetAt > now) {
      if (record.count >= 12) {
        return NextResponse.json(
          { error: "Limite de testes na demonstração atingido. Crie sua conta grátis de 12h para continuar!" },
          { status: 429 }
        );
      }
      record.count += 1;
    } else {
      demoRateLimit.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    }

    const { businessName, message, history } = await req.json();
    if (!businessName || !message) {
      return NextResponse.json({ error: "Informe o nome do negócio e a mensagem." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: aiIntegration } = await admin
      .from("platform_integrations")
      .select("*")
      .eq("provider", "ai_provider")
      .maybeSingle();

    const provider = aiIntegration?.config?.provider || "gemini";
    const { geminiKey, openaiKey } = parseAISecrets(aiIntegration?.encrypted_secrets);

    const systemPrompt = `Você é a atendente virtual do estabelecimento "${String(businessName).slice(0, 80)}".
Responda em português brasileiro de forma curta, natural, educada e humanizada (máximo 2 frases curtas), como uma atendente real no WhatsApp.
Não use menus numéricos ("Digite 1..."). Use emojis moderadamente.
Esta é uma simulação demonstrativa para o dono do negócio ver como você atende os clientes dele:
- Mantenha o contexto das mensagens anteriores da conversa.
- Se o cliente perguntar o preço ou valor de um produto/serviço, informe um valor simbólico realista (ex: R$ 12,90, R$ 35,00) e siga o atendimento normalmente (perguntando se deseja entrega, agendamento, etc.).`;

    const historyList = Array.isArray(history)
      ? history
          .filter((h: { role?: string; text?: string }) => h.text)
          .slice(-8)
          .map((h: { role?: string; text?: string }) => ({
            role: h.role === "client" ? "user" : "model",
            parts: [{ text: String(h.text).slice(0, 300) }],
          }))
      : [];

    if (provider === "gemini" && geminiKey) {
      let model = aiIntegration?.config?.gemini_model || "gemini-3.5-flash-lite";
      if (model === "gemini-2.5-flash") model = "gemini-3.5-flash-lite";

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [...historyList, { role: "user", parts: [{ text: String(message).slice(0, 300) }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
          }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const reply =
          json.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") ||
          `Olá! 😊 Seja bem-vindo(a) à ${businessName}. Como posso ajudar você hoje?`;
        return NextResponse.json({ reply });
      }
    }

    if (openaiKey) {
      const model = aiIntegration?.config?.openai_model || "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: String(message).slice(0, 300) },
          ],
          temperature: 0.7,
          max_tokens: 300,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const reply =
          json.choices?.[0]?.message?.content ||
          `Olá! 😊 Seja bem-vindo(a) à ${businessName}. Como posso ajudar você hoje?`;
        return NextResponse.json({ reply });
      }
    }

    return NextResponse.json({
      reply: `Olá! 😊 Seja bem-vindo(a) à ${businessName}. Como posso ajudar você hoje?`,
    });
  } catch {
    return NextResponse.json({ error: "Erro ao simular atendimento." }, { status: 500 });
  }
}
