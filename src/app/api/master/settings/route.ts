import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireMasterAdmin } from "@/lib/trial";
import { decryptSecret, encryptSecret } from "@/lib/encryption";
import { maskSecret } from "@/lib/utils";
import { parseAISecrets } from "@/lib/ai-engine";

export async function GET() {
  const adminProfile = await requireMasterAdmin();
  if (!adminProfile) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const admin = createAdminClient();
  const [{ data: settings }, { data: integrations }] = await Promise.all([
    admin.from("platform_settings").select("*"),
    admin.from("platform_integrations").select("*"),
  ]);

  const maskedIntegrations = (integrations ?? []).map((item) => {
    if (item.provider === "ai_provider") {
      const { geminiKey, openaiKey } = parseAISecrets(item.encrypted_secrets);
      return {
        id: item.id,
        provider: item.provider,
        environment: item.environment,
        is_enabled: item.is_enabled,
        config: item.config,
        has_secret: Boolean(geminiKey || openaiKey),
        gemini_has_secret: Boolean(geminiKey),
        gemini_masked_secret: maskSecret(geminiKey),
        openai_has_secret: Boolean(openaiKey),
        openai_masked_secret: maskSecret(openaiKey),
        last_tested_at: item.last_tested_at,
        last_test_status: item.last_test_status,
      };
    }

    return {
      id: item.id,
      provider: item.provider,
      environment: item.environment,
      is_enabled: item.is_enabled,
      config: item.config,
      has_secret: Boolean(item.encrypted_secrets),
      masked_secret: maskSecret(decryptSecret(item.encrypted_secrets)),
      last_tested_at: item.last_tested_at,
      last_test_status: item.last_test_status,
    };
  });

  return NextResponse.json({
    settings: settings ?? [],
    integrations: maskedIntegrations,
  });
}

export async function PUT(req: NextRequest) {
  const adminProfile = await requireMasterAdmin();
  if (!adminProfile) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const body = await req.json();
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  if (body.type === "setting" && body.key) {
    await admin
      .from("platform_settings")
      .upsert(
        {
          key: body.key,
          value: body.value,
          updated_by: adminProfile.id,
          updated_at: nowIso,
        },
        { onConflict: "key" }
      );
    return NextResponse.json({ success: true });
  }

  if (body.type === "integration" && body.provider) {
    if (body.provider === "ai_provider") {
      const { data: existing } = await admin
        .from("platform_integrations")
        .select("encrypted_secrets, config")
        .eq("provider", "ai_provider")
        .maybeSingle();

      const currentSecrets = parseAISecrets(existing?.encrypted_secrets);
      const nextGeminiKey =
        typeof body.gemini_secret === "string" && body.gemini_secret.trim().length > 0
          ? body.gemini_secret.trim()
          : currentSecrets.geminiKey;
      const nextOpenaiKey =
        typeof body.openai_secret === "string" && body.openai_secret.trim().length > 0
          ? body.openai_secret.trim()
          : currentSecrets.openaiKey;

      const mergedConfig = {
        ...(existing?.config || {}),
        ...(body.config || {}),
      };

      await admin
        .from("platform_integrations")
        .update({
          environment: body.environment || "production",
          is_enabled: Boolean(body.is_enabled),
          config: mergedConfig,
          encrypted_secrets: encryptSecret(
            JSON.stringify({ gemini_key: nextGeminiKey, openai_key: nextOpenaiKey })
          ),
          updated_by: adminProfile.id,
          updated_at: nowIso,
        })
        .eq("provider", "ai_provider");

      return NextResponse.json({ success: true });
    }

    const updatePayload: Record<string, unknown> = {
      environment: body.environment || "sandbox",
      is_enabled: Boolean(body.is_enabled),
      config: body.config || {},
      updated_by: adminProfile.id,
      updated_at: nowIso,
    };

    if (body.secret && typeof body.secret === "string" && body.secret.trim().length > 0) {
      updatePayload.encrypted_secrets = encryptSecret(body.secret.trim());
    }

    await admin
      .from("platform_integrations")
      .update(updatePayload)
      .eq("provider", body.provider);

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Requisição inválida" }, { status: 400 });
}

// Test AI provider connection
export async function POST(req: NextRequest) {
  const adminProfile = await requireMasterAdmin();
  if (!adminProfile) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const body = await req.json();
  const provider = body.provider === "openai" ? "openai" : "gemini";
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: aiInt } = await admin
    .from("platform_integrations")
    .select("*")
    .eq("provider", "ai_provider")
    .maybeSingle();

  const savedSecrets = parseAISecrets(aiInt?.encrypted_secrets);

  if (provider === "gemini") {
    const apiKey =
      (typeof body.secret === "string" && body.secret.trim()) || savedSecrets.geminiKey;
    const model = body.model || aiInt?.config?.gemini_model || "gemini-3.5-flash-lite";

    if (!apiKey) {
      return NextResponse.json({
        connected: false,
        message: "Informe a Gemini API Key antes de testar.",
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: "Responda apenas: OK" }] }],
          generationConfig: { maxOutputTokens: 10 },
        }),
      }
    );

    const connected = res.ok;
    let detail = "";
    if (!connected) {
      const errJson = await res.json().catch(() => null);
      detail = errJson?.error?.message ? ` — ${errJson.error.message}` : "";
    }
    const message =
      res.status === 429
        ? "Limite gratuito da API Gemini atingido no momento."
        : connected
          ? `Conectado com sucesso ao modelo ${model}!`
          : `Falha na conexão com Gemini (HTTP ${res.status})${detail}`;

    await admin
      .from("platform_integrations")
      .update({
        last_tested_at: nowIso,
        last_test_status: connected ? "connected" : "disconnected",
      })
      .eq("provider", "ai_provider");

    return NextResponse.json({ connected, message });
  }

  const apiKey =
    (typeof body.secret === "string" && body.secret.trim()) || savedSecrets.openaiKey;
  const model = body.model || aiInt?.config?.openai_model || "gpt-4o-mini";

  if (!apiKey) {
    return NextResponse.json({
      connected: false,
      message: "Informe a OpenAI API Key antes de testar.",
    });
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: "Responda apenas: OK" }],
      max_tokens: 10,
    }),
  });

  const connected = res.ok;
  const message = connected
    ? `Conectado com sucesso ao modelo ${model}!`
    : `Falha na conexão com OpenAI (HTTP ${res.status}).`;

  await admin
    .from("platform_integrations")
    .update({
      last_tested_at: nowIso,
      last_test_status: connected ? "connected" : "disconnected",
    })
    .eq("provider", "ai_provider");

  return NextResponse.json({ connected, message });
}
