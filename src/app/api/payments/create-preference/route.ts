import { NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { getAuthenticatedProfile } from "@/lib/trial";
import { decryptSecret } from "@/lib/encryption";

export async function POST() {
  const profile = await getAuthenticatedProfile();
  if (!profile?.tenant_id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const admin = createAdminClient();
  const tenantId = profile.tenant_id;

  const [{ data: tenant }, { data: pricingRow }, { data: mpIntegration }] = await Promise.all([
    admin.from("tenants").select("id, name, email, owner_name, activation_status").eq("id", tenantId).single(),
    admin.from("platform_settings").select("value").eq("key", "pricing").maybeSingle(),
    admin.from("platform_integrations").select("*").eq("provider", "mercadopago").maybeSingle(),
  ]);

  if (!tenant) {
    return NextResponse.json({ error: "Estabelecimento não encontrado" }, { status: 404 });
  }

  if (tenant.activation_status === "active") {
    return NextResponse.json({ error: "Sua conta já está ativa." }, { status: 400 });
  }

  const accessToken =
    decryptSecret(mpIntegration?.encrypted_secrets) ||
    process.env.MERCADOPAGO_ACCESS_TOKEN ||
    "";

  if (!accessToken) {
    return NextResponse.json(
      { error: "Mercado Pago ainda não foi configurado pelo administrador da plataforma." },
      { status: 503 }
    );
  }

  const price = Number(pricingRow?.value?.activation_price ?? 69.9);
  const title = pricingRow?.value?.offer_title || "Ativação Vitalícia AtendeIA";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const mpRes = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      "X-Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({
      transaction_amount: price,
      description: `${title} - ${tenant.name}`,
      payment_method_id: "pix",
      payer: {
        email: tenant.email,
        first_name: tenant.owner_name || tenant.name,
      },
      external_reference: tenantId,
      notification_url: `${appUrl}/api/webhooks/mercadopago`,
    }),
  });

  if (!mpRes.ok) {
    const errText = await mpRes.text();
    console.error("Mercado Pago Pix error:", errText);
    return NextResponse.json(
      { error: "Erro ao gerar QR Code Pix no Mercado Pago." },
      { status: 502 }
    );
  }

  const payment = await mpRes.json();
  const txData = payment.point_of_interaction?.transaction_data;

  await admin.from("payments").upsert(
    {
      tenant_id: tenantId,
      external_payment_id: String(payment.id),
      provider: "mercadopago",
      amount: price,
      currency: "BRL",
      status: "awaiting_payment",
      raw_status: payment.status,
    },
    { onConflict: "external_payment_id" }
  );

  return NextResponse.json({
    paymentId: String(payment.id),
    qrCodeBase64: txData?.qr_code_base64 || null,
    qrCodeText: txData?.qr_code || null,
  });
}
