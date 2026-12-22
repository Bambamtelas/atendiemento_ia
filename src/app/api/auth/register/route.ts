import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { isValidBrazilianPhone, normalizePhone } from "@/lib/utils";

const registerSchema = z
  .object({
    fullName: z.string().min(3, "Informe seu nome completo"),
    companyName: z.string().min(2, "Informe o nome da empresa ou estabelecimento"),
    whatsapp: z.string().refine(isValidBrazilianPhone, "Número de WhatsApp inválido"),
    email: z.string().email("E-mail inválido"),
    password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres"),
    confirmPassword: z.string(),
    acceptedTerms: z.literal(true, {
      message: "Você deve aceitar os termos de uso e política de privacidade",
    }),
    websiteTrap: z.string().optional(), // Honeypot against bots
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não coincidem",
    path: ["confirmPassword"],
  });

// Simple in-memory rate limiter per IP
const ipAttempts = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const now = Date.now();
    const record = ipAttempts.get(ip);
    if (record && record.resetAt > now) {
      if (record.count >= 5) {
        return NextResponse.json(
          { error: "Muitas tentativas de cadastro. Aguarde alguns minutos." },
          { status: 429 }
        );
      }
      record.count += 1;
    } else {
      ipAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Honeypot check
    if (data.websiteTrap && data.websiteTrap.trim().length > 0) {
      return NextResponse.json({ error: "Cadastro bloqueado." }, { status: 400 });
    }

    const admin = createAdminClient();
    const normalizedEmail = data.email.trim().toLowerCase();
    const normalizedWhatsapp = normalizePhone(data.whatsapp);

    // Check duplicate email in profiles
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        { error: "Este e-mail já está cadastrado. Faça login para continuar." },
        { status: 409 }
      );
    }

    // Read platform trial & pricing settings
    const { data: settingsRows } = await admin
      .from("platform_settings")
      .select("key, value")
      .in("key", ["trial", "pricing"]);

    const trialConfig = settingsRows?.find((r) => r.key === "trial")?.value ?? {
      default_hours: 12,
      allow_new_trials: true,
    };
    const pricingConfig = settingsRows?.find((r) => r.key === "pricing")?.value ?? {
      activation_price: 69.9,
      billing_model: "one_time",
      offer_title: "Ativação do Sistema",
    };

    if (trialConfig.allow_new_trials === false) {
      return NextResponse.json(
        { error: "Novos períodos de teste estão temporariamente desativados." },
        { status: 403 }
      );
    }

    const trialHours = Number(trialConfig.default_hours) || 12;
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + trialHours * 60 * 60 * 1000);

    // Create user in Supabase Auth
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        full_name: data.fullName.trim(),
        company_name: data.companyName.trim(),
      },
    });

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: authError?.message || "Erro ao criar usuário." },
        { status: 400 }
      );
    }

    const userId = authData.user.id;
    const isMaster =
      Boolean(process.env.MASTER_ADMIN_EMAIL) &&
      normalizedEmail === process.env.MASTER_ADMIN_EMAIL!.trim().toLowerCase();

    // Create tenant
    const { data: tenant, error: tenantError } = await admin
      .from("tenants")
      .insert({
        name: data.companyName.trim(),
        owner_name: data.fullName.trim(),
        whatsapp: normalizedWhatsapp,
        email: normalizedEmail,
        trial_started_at: startedAt.toISOString(),
        trial_expires_at: expiresAt.toISOString(),
        account_status: isMaster ? "active" : "trial",
        activation_status: isMaster ? "active" : "pending",
        payment_status: isMaster ? "approved" : "awaiting_payment",
      })
      .select("id")
      .single();

    if (tenantError || !tenant) {
      console.error("Tenant insert error:", tenantError);
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: `Erro ao criar estabelecimento: ${tenantError?.message || "desconhecido"}` },
        { status: 500 }
      );
    }

    // Create profile
    await admin.from("profiles").insert({
      id: userId,
      tenant_id: tenant.id,
      full_name: data.fullName.trim(),
      email: normalizedEmail,
      whatsapp: normalizedWhatsapp,
      role: isMaster ? "master_admin" : "client",
      accepted_terms_at: startedAt.toISOString(),
    });

    // Create default tenant_settings, ai_agent, ai_prompt, subscription, trial_period, business_hours
    await admin.from("tenant_settings").insert({ tenant_id: tenant.id });

    const { data: agent } = await admin
      .from("ai_agents")
      .insert({
        tenant_id: tenant.id,
        agent_name: `Atendente ${data.companyName.trim()}`,
      })
      .select("id")
      .single();

    if (agent) {
      await admin.from("ai_prompts").insert({
        tenant_id: tenant.id,
        agent_id: agent.id,
        custom_prompt: `Você é a atendente virtual da ${data.companyName.trim()}. Converse de maneira natural, educada e acolhedora, ajudando os clientes com base nas informações do estabelecimento.`,
        version: 1,
        is_current: true,
      });
    }

    await admin.from("subscriptions").insert({
      tenant_id: tenant.id,
      plan_name: pricingConfig.offer_title || "Ativação Única",
      billing_model: pricingConfig.billing_model || "one_time",
      amount: pricingConfig.activation_price || 69.9,
      status: isMaster ? "active" : "trial",
    });

    await admin.from("trial_periods").insert({
      tenant_id: tenant.id,
      started_at: startedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
    });

    const defaultHours = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      tenant_id: tenant.id,
      day_of_week: day,
      is_open: day !== 0,
      periods:
        day === 6
          ? [{ open: "09:00", close: "13:00" }]
          : day === 0
            ? []
            : [{ open: "09:00", close: "18:00" }],
    }));
    await admin.from("business_hours").insert(defaultHours);

    return NextResponse.json({
      success: true,
      tenantId: tenant.id,
      trialExpiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Erro interno ao realizar cadastro." }, { status: 500 });
  }
}
