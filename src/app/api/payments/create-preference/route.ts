import { NextResponse } from "next/server";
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
    admin.from("tenants").select("id, name, email, activation_status").eq("id", tenantId).single(),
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
  const title = pricingRow?.value?.offer_title || "Ativação do Sistema AtendeIA";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      items: [
        {
          id: `activation-${tenantId}`,
          title: `${title} - ${tenant.name}`,
          quantity: 1,
          currency_id: "BRL",
          unit_price: price,
        },
      ],
      payer: {
        email: tenant.email,
      },
      external_reference: tenantId,
      notification_url: `${appUrl}/api/webhooks/mercadopago`,
      back_urls: {
        success: `${appUrl}/dashboard/pagamento?status=success`,
        pending: `${appUrl}/dashboard/pagamento?status=pending`,
        failure: `${appUrl}/dashboard/pagamento?status=failure`,
      },
      auto_return: "approved",
    }),
  });

  if (!mpRes.ok) {
    const errText = await mpRes.text();
    console.error("Mercado Pago preference error:", errText);
    return NextResponse.json(
      { error: "Erro ao criar checkout no Mercado Pago." },
      { status: 502 }
    );
  }

  const pref = await mpRes.json();

  await admin.from("payments").insert({
    tenant_id: tenantId,
    preference_id: pref.id,
    provider: "mercadopago",
    amount: price,
    currency: "BRL",
    status: "awaiting_payment",
  });

  const checkoutUrl =
    mpIntegration?.environment === "production" ? pref.init_point : pref.sandbox_init_point || pref.init_point;

  return NextResponse.json({
    preferenceId: pref.id,
    checkoutUrl,
  });
}
