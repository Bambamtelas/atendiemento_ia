import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireMasterAdmin } from "@/lib/trial";
import { decryptSecret, encryptSecret } from "@/lib/encryption";
import { maskSecret } from "@/lib/utils";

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

  const maskedIntegrations = (integrations ?? []).map((item) => ({
    id: item.id,
    provider: item.provider,
    environment: item.environment,
    is_enabled: item.is_enabled,
    config: item.config,
    has_secret: Boolean(item.encrypted_secrets),
    masked_secret: maskSecret(decryptSecret(item.encrypted_secrets)),
    last_tested_at: item.last_tested_at,
    last_test_status: item.last_test_status,
  }));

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
