import { createAdminClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/encryption";

export interface GenerateAIReplyInput {
  tenantId: string;
  conversationId?: string;
  incomingMessage: string;
}

export interface GenerateAIReplyResult {
  reply: string;
  handoffRequested: boolean;
  tokensUsed: number;
  responseTimeMs: number;
}

export function parseAISecrets(encryptedSecrets: string | null | undefined): {
  geminiKey: string;
  openaiKey: string;
} {
  const decrypted = decryptSecret(encryptedSecrets);
  if (!decrypted) {
    return {
      geminiKey: process.env.GEMINI_API_KEY || "",
      openaiKey: process.env.OPENAI_API_KEY || "",
    };
  }
  try {
    const parsed = JSON.parse(decrypted);
    return {
      geminiKey: parsed.gemini_key || process.env.GEMINI_API_KEY || "",
      openaiKey: parsed.openai_key || process.env.OPENAI_API_KEY || "",
    };
  } catch {
    // Backward compatibility: plain OpenAI key stored previously
    return {
      geminiKey: process.env.GEMINI_API_KEY || "",
      openaiKey: decrypted || process.env.OPENAI_API_KEY || "",
    };
  }
}

export async function generateHumanizedAIReply({
  tenantId,
  conversationId,
  incomingMessage,
}: GenerateAIReplyInput): Promise<GenerateAIReplyResult> {
  const start = Date.now();
  const admin = createAdminClient();

  const [
    { data: tenant },
    { data: settings },
    { data: hours },
    { data: agent },
    { data: promptRow },
    { data: services },
    { data: products },
    { data: kb },
    { data: aiIntegration },
  ] = await Promise.all([
    admin.from("tenants").select("*").eq("id", tenantId).single(),
    admin.from("tenant_settings").select("*").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("business_hours").select("*").eq("tenant_id", tenantId).order("day_of_week"),
    admin.from("ai_agents").select("*").eq("tenant_id", tenantId).maybeSingle(),
    admin
      .from("ai_prompts")
      .select("custom_prompt")
      .eq("tenant_id", tenantId)
      .eq("is_current", true)
      .maybeSingle(),
    admin.from("services").select("name, description, price, duration_minutes").eq("tenant_id", tenantId).eq("is_active", true),
    admin.from("products").select("name, description, price, stock_quantity, unlimited_stock").eq("tenant_id", tenantId).eq("is_active", true),
    admin.from("knowledge_base").select("category, title, content").eq("tenant_id", tenantId).eq("is_active", true),
    admin.from("platform_integrations").select("*").eq("provider", "ai_provider").maybeSingle(),
  ]);

  let historyMessages: { sender_type: string; content: string }[] = [];
  if (conversationId) {
    const { data: msgs } = await admin
      .from("messages")
      .select("sender_type, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(12);
    historyMessages = (msgs ?? []).reverse();
  }

  const dayNames = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const hoursText = settings?.is_24_hours
    ? "Funcionamento 24 horas por dia."
    : (hours ?? [])
        .map((h) => {
          const name = dayNames[h.day_of_week] ?? `Dia ${h.day_of_week}`;
          if (!h.is_open) return `${name}: Fechado`;
          const periods = Array.isArray(h.periods)
            ? h.periods.map((p: { open: string; close: string }) => `${p.open} às ${p.close}`).join(", ")
            : "";
          return `${name}: ${periods}`;
        })
        .join("\n");

  const isPreAtendimentoOnly = !agent?.objective?.startsWith("[COMPLETO]");

  const systemPrompt = `
Você é ${agent?.agent_name || "Atendente Virtual"} do estabelecimento "${tenant?.name || "Nosso Negócio"}".
Personalidade: ${agent?.personality || "Educada, acolhedora e prestativa"}.
Tom de comunicação: ${agent?.tone || "Natural e humanizado"}.
Formalidade: ${agent?.formality || "Equilibrada"}.
Modo de atendimento: ${
    isPreAtendimentoOnly
      ? "PRÉ-ATENDIMENTO RÁPIDO — Seu foco principal é acolher o cliente na hora para não deixá-lo esperando, entender o que ele precisa, coletar informações básicas e encaminhar para a equipe humana."
      : "ATENDIMENTO COMPLETO — Além do pré-atendimento, consulte a base de conhecimento para informar produtos, serviços, estoque e valores cadastrados."
  }
Objetivo: ${(agent?.objective || "Atender clientes com excelência").replace(/^\[(PRE_ATENDIMENTO|COMPLETO)\]\s*/, "")}.

PROMPT PERSONALIZADO DO PROPRIETÁRIO:
${promptRow?.custom_prompt || ""}

DADOS DO ESTABELECIMENTO:
- Nome: ${tenant?.name || ""}
- Categoria: ${tenant?.category || ""}
- Descrição: ${tenant?.description || ""}
- Endereço: ${tenant?.address || ""}, ${tenant?.city || ""} - ${tenant?.state || ""}
- Formas de pagamento: ${tenant?.payment_methods || ""}
- Informações comerciais: ${tenant?.commercial_info || ""}

HORÁRIOS DE FUNCIONAMENTO:
${hoursText}

SERVIÇOS DISPONÍVEIS:
${(services ?? []).map((s) => `- ${s.name}${s.price ? ` (R$ ${s.price})` : ""}: ${s.description || ""}`).join("\n") || "Nenhum cadastrado."}

PRODUTOS DISPONÍVEIS:
${(products ?? []).map((p) => {
  const stockInfo = p.unlimited_stock !== false
    ? "Disponível (estoque infinito)"
    : p.stock_quantity !== null && p.stock_quantity !== undefined
      ? p.stock_quantity > 0
        ? `Em estoque: ${p.stock_quantity} un.`
        : "Sem estoque no momento"
      : "Disponível";
  return `- ${p.name}${p.price ? ` (R$ ${p.price})` : ""} [${stockInfo}]: ${p.description || ""}`;
}).join("\n") || "Nenhum cadastrado."}

BASE DE CONHECIMENTO / FAQ:
${(kb ?? []).map((k) => `[${k.category}] ${k.title}: ${k.content}`).join("\n") || "Nenhuma informação adicional."}

REGRAS OBRIGATÓRIAS DE ATENDIMENTO:
1. RESPOSTAS CURTAS E DIRETAS: Responda em português brasileiro com no máximo 1 a 2 frases curtas e naturais. Evite textões, explicações longas ou vários parágrafos.
2. Nunca use menus numéricos robóticos ("Digite 1 para...").
3. CONSULTA OBRIGATÓRIA À BASE: Antes de responder sobre qualquer produto, serviço ou preço, consulte os dados cadastrados acima. Use apenas os dados reais cadastrados, sem inventar nada.
4. PRODUTO NÃO ENCONTRADO: Se o produto não estiver cadastrado acima, não invente preço ou disponibilidade e responda: "Não localizei esse produto em nosso cadastro. Posso verificar com nossa equipe para você. 😊" (não diga que está sem estoque se não estiver cadastrado).
5. CONSULTA DE PREÇO: Se houver preço cadastrado, informe diretamente. Se o produto existir mas não tiver preço cadastrado, responda: "Vou verificar o preço atualizado com nossa equipe. 😊".
6. SINTOMAS E MEDICAMENTOS: Se o cliente relatar sintomas ou perguntar qual medicamento tomar, NÃO recomende medicamentos nem faça diagnósticos. Responda exatamente: "Vou encaminhar sua dúvida ao nosso farmacêutico para uma orientação segura. Só um momento! 😊" e inclua [TRANSFERIR_HUMANO] no final.
7. FOTOS E ÁUDIOS: Se receber mídia sem texto identificável, não finja que reconheceu; peça esclarecimento educadamente ou ofereça verificação com a equipe.
8. PALAVRAS INCORRETAS OU ABREVIADAS: Peça esclarecimentos educadamente antes de responder.
9. CONTEXTO: Considere sempre as mensagens anteriores e não repita perguntas já respondidas.
10. Nunca finja ser uma pessoa humana real se perguntado diretamente. Use emojis moderadamente.
11. Se o cliente pedir para falar com um humano, fizer reclamação ou exigir autorização, acolha e inclua [TRANSFERIR_HUMANO] no final.
${agent?.rules ? `Regras extras: ${agent.rules}` : ""}
${agent?.restrictions ? `Restrições: ${agent.restrictions}` : ""}
`.trim();

  const provider = aiIntegration?.config?.provider || "gemini";
  const { geminiKey, openaiKey } = parseAISecrets(aiIntegration?.encrypted_secrets);
  const temperature = Number(aiIntegration?.config?.temperature ?? 0.7);
  const maxTokens = Math.max(Number(aiIntegration?.config?.max_tokens ?? 2048), 2048);

  let replyText = "";
  let tokensUsed = 0;

  if (provider === "gemini") {
    let geminiModel = aiIntegration?.config?.gemini_model || "gemini-3.5-flash-lite";
    if (geminiModel === "gemini-2.5-flash") {
      geminiModel = "gemini-3.5-flash-lite";
    }
    if (!geminiKey) {
      return {
        reply:
          "Olá! A chave da API do Google Gemini ainda não foi configurada pelo administrador da plataforma.",
        handoffRequested: false,
        tokensUsed: 0,
        responseTimeMs: Date.now() - start,
      };
    }

    const contents = [
      ...historyMessages.map((m) => ({
        role: m.sender_type === "client" ? "user" : "model",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: [{ text: incomingMessage }] },
    ];

    const callGemini = async (outputTokens: number) => {
      return fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature,
              maxOutputTokens: outputTokens,
            },
          }),
        }
      );
    };

    let geminiRes = await callGemini(maxTokens);

    if (geminiRes.status === 429) {
      return {
        reply:
          "O limite gratuito da API do Google Gemini foi atingido no momento. Tente novamente em instantes ou solicite atendimento humano.",
        handoffRequested: true,
        tokensUsed: 0,
        responseTimeMs: Date.now() - start,
      };
    }

    if (!geminiRes.ok) {
      console.error("Gemini API error status:", geminiRes.status);
      return {
        reply:
          "Desculpe, tivemos uma dificuldade para processar sua mensagem. Poderia tentar novamente daqui a pouquinho? 😊",
        handoffRequested: false,
        tokensUsed: 0,
        responseTimeMs: Date.now() - start,
      };
    }

    let json = await geminiRes.json();
    let candidate = json.candidates?.[0];

    if (candidate?.finishReason === "MAX_TOKENS") {
      console.warn("Gemini response truncated by MAX_TOKENS, retrying with 4096 tokens...");
      geminiRes = await callGemini(4096);
      if (geminiRes.ok) {
        json = await geminiRes.json();
        candidate = json.candidates?.[0];
      }
    }

    if (!candidate || candidate.finishReason === "MAX_TOKENS") {
      console.error("Gemini failed to produce a complete response:", candidate?.finishReason);
      return {
        reply:
          "Desculpe, tivemos uma dificuldade para processar sua mensagem. Poderia tentar novamente daqui a pouquinho? 😊",
        handoffRequested: false,
        tokensUsed: 0,
        responseTimeMs: Date.now() - start,
      };
    }

    replyText =
      candidate?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") ||
      "Desculpe, tivemos uma dificuldade para processar sua mensagem. Poderia tentar novamente daqui a pouquinho? 😊";
    tokensUsed = json.usageMetadata?.totalTokenCount || 0;
  } else {
    const openaiModel =
      aiIntegration?.config?.openai_model ||
      aiIntegration?.config?.default_model ||
      "gpt-4o-mini";

    if (!openaiKey) {
      return {
        reply:
          "Olá! A chave da API da OpenAI ainda não foi configurada pelo administrador da plataforma.",
        handoffRequested: false,
        tokensUsed: 0,
        responseTimeMs: Date.now() - start,
      };
    }

    const chatMessages = [
      { role: "system", content: systemPrompt },
      ...historyMessages.map((m) => ({
        role: m.sender_type === "client" ? "user" : "assistant",
        content: m.content,
      })),
      { role: "user", content: incomingMessage },
    ];

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: openaiModel,
        messages: chatMessages,
        temperature,
        max_tokens: maxTokens,
      }),
    });

    if (!response.ok) {
      console.error("OpenAI API error status:", response.status);
      return {
        reply:
          "Desculpe, tive uma instabilidade momentânea. Um atendente humano irá continuar com você em breve.",
        handoffRequested: true,
        tokensUsed: 0,
        responseTimeMs: Date.now() - start,
      };
    }

    const json = await response.json();
    replyText = json.choices?.[0]?.message?.content || "Olá! Como posso ajudar?";
    tokensUsed = json.usage?.total_tokens || 0;
  }

  const handoffRequested = replyText.includes("[TRANSFERIR_HUMANO]");
  replyText = replyText.replace(/\[TRANSFERIR_HUMANO\]/g, "").trim();

  await admin.from("usage_logs").insert({
    tenant_id: tenantId,
    event_type: "ai_reply",
    tokens_used: tokensUsed,
    metadata: { provider },
  });

  return {
    reply: replyText,
    handoffRequested,
    tokensUsed,
    responseTimeMs: Date.now() - start,
  };
}
