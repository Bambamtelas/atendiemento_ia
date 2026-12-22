import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActiveTenantAccess } from "@/lib/trial";
import { decryptSecret } from "@/lib/encryption";

async function getEvolutionConfig() {
  const admin = createAdminClient();
  const { data } = await admin
    .from("platform_integrations")
    .select("*")
    .eq("provider", "evolution_api")
    .maybeSingle();

  const baseUrl = (data?.config?.base_url || process.env.EVOLUTION_API_URL || "").replace(/\/$/, "");
  const apiKey = decryptSecret(data?.encrypted_secrets) || process.env.EVOLUTION_API_KEY || "";
  return { baseUrl, apiKey };
}

export async function GET() {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const { data: instance } = await admin
    .from("whatsapp_instances")
    .select("*")
    .eq("tenant_id", auth.profile.tenant_id)
    .maybeSingle();

  return NextResponse.json({ instance });
}

export async function POST(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { action, phone, message } = await req.json();
  const tenantId = auth.profile.tenant_id;
  const admin = createAdminClient();
  const { baseUrl, apiKey } = await getEvolutionConfig();

  if (!baseUrl || !apiKey) {
    return NextResponse.json(
      { error: "Evolution API ainda não foi configurada pelo administrador da plataforma." },
      { status: 503 }
    );
  }

  const instanceName = `tenant_${tenantId.replace(/-/g, "").slice(0, 16)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (action === "connect") {
    // Create instance in Evolution API
    const createRes = await fetch(`${baseUrl}/instance/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: apiKey },
      body: JSON.stringify({
        instanceName,
        qrcode: true,
        integration: "WHATSAPP-BAILEYS",
        webhook: {
          url: `${appUrl}/api/webhooks/whatsapp`,
          byEvents: false,
          base64: false,
          events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
        },
      }),
    });

    const createData = await createRes.json().catch(() => ({}));
    const qrCode = createData?.qrcode?.base64 || null;

    await admin.from("whatsapp_instances").upsert(
      {
        tenant_id: tenantId,
        instance_name: instanceName,
        status: "connecting",
        qr_code: qrCode,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id" }
    );

    return NextResponse.json({ instanceName, qrCode, status: "connecting" });
  }

  if (action === "status") {
    const res = await fetch(`${baseUrl}/instance/connectionState/${instanceName}`, {
      headers: { apikey: apiKey },
    });
    const data = await res.json().catch(() => ({}));
    const state = data?.instance?.state === "open" ? "connected" : "disconnected";

    await admin
      .from("whatsapp_instances")
      .update({
        status: state,
        last_connected_at: state === "connected" ? new Date().toISOString() : undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("tenant_id", tenantId);

    return NextResponse.json({ status: state });
  }

  if (action === "disconnect") {
    await fetch(`${baseUrl}/instance/logout/${instanceName}`, {
      method: "DELETE",
      headers: { apikey: apiKey },
    });
    await admin
      .from("whatsapp_instances")
      .update({ status: "disconnected", qr_code: null, updated_at: new Date().toISOString() })
      .eq("tenant_id", tenantId);

    return NextResponse.json({ status: "disconnected" });
  }

  if (action === "test_send" && phone && message) {
    const sendRes = await fetch(`${baseUrl}/message/sendText/${instanceName}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: apiKey },
      body: JSON.stringify({ number: phone, text: message }),
    });
    if (!sendRes.ok) {
      return NextResponse.json({ error: "Falha ao enviar mensagem de teste." }, { status: 502 });
    }
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
}
