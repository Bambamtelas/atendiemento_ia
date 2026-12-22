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
    admin.from("products").select("name, description, price").eq("tenant_id", tenantId).eq("is_active", true),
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

  const systemPrompt = `
Você é ${agent?.agent_name || "Atendente Virtual"} do estabelecimento "${tenant?.name || "Nosso Negócio"}".
Personalidade: ${agent?.personality || "Educada, acolhedora e prestativa"}.
Tom de comunicação: ${agent?.tone || "Natural e humanizado"}.
Formalidade: ${agent?.formality || "Equilibrada"}.
Objetivo: ${agent?.objective || "Atender clientes com excelência"}.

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
${(products ?? []).map((p) => `- ${p.name}${p.price ? ` (R$ ${p.price})` : ""}: ${p.description || ""}`).join("\n") || "Nenhum cadastrado."}

BASE DE CONHECIMENTO / FAQ:
${(kb ?? []).map((k) => `[${k.category}] ${k.title}: ${k.content}`).join("\n") || "Nenhuma informação adicional."}

REGRAS OBRIGATÓRIAS:
1. Nunca use menus numéricos robóticos ("Digite 1 para..."). Converse de forma natural e humanizada.
2. Não invente preços, serviços ou informações que não estejam cadastradas acima.
3. Nunca finja ser uma pessoa humana real se perguntado diretamente.
4. Use emojis moderadamente.
5. Se o cliente pedir para falar com um humano, fizer uma reclamação grave, ou exigir autorização que você não tem, responda acolhendo e inclua exatamente a tag [TRANSFERIR_HUMANO] no final da sua resposta.
${agent?.rules ? `Regras extras: ${agent.rules}` : ""}
${agent?.restrictions ? `Restrições: ${agent.restrictions}` : ""}
`.trim();

  const apiKey =
    decryptSecret(aiIntegration?.encrypted_secrets) || process.env.OPENAI_API_KEY || "";
  const model = aiIntegration?.config?.default_model || "gpt-4o-mini";

  if (!apiKey) {
    return {
      reply:
        "Olá! O provedor de IA ainda não foi configurado pelo administrador da plataforma. Por favor, aguarde ou entre em contato com o suporte.",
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
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: chatMessages,
      temperature: Number(aiIntegration?.config?.temperature ?? 0.7),
      max_tokens: Number(aiIntegration?.config?.max_tokens ?? 600),
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("AI Provider Error:", errText);
    return {
      reply: "Desculpe, tive uma instabilidade momentânea. Um atendente humano irá continuar com você em breve.",
      handoffRequested: true,
      tokensUsed: 0,
      responseTimeMs: Date.now() - start,
    };
  }

  const json = await response.json();
  let replyText: string = json.choices?.[0]?.message?.content || "Olá! Como posso ajudar?";
  const tokensUsed: number = json.usage?.total_tokens || 0;
  const handoffRequested = replyText.includes("[TRANSFERIR_HUMANO]");
  replyText = replyText.replace(/\[TRANSFERIR_HUMANO\]/g, "").trim();

  await admin.from("usage_logs").insert({
    tenant_id: tenantId,
    event_type: "ai_reply",
    tokens_used: tokensUsed,
    metadata: { model },
  });

  return {
    reply: replyText,
    handoffRequested,
    tokensUsed,
    responseTimeMs: Date.now() - start,
  };
}
