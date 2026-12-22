import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/encryption";

function verifyMercadoPagoSignature(req: NextRequest, dataId: string, secret: string): boolean {
  if (!secret) return true; // If no webhook secret configured, rely on official API verification
  const xSignature = req.headers.get("x-signature");
  const xRequestId = req.headers.get("x-request-id");
  if (!xSignature || !xRequestId) return false;

  const parts = Object.fromEntries(
    xSignature.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const hmac = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  return hmac === v1;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const topic = body.type || body.topic || new URL(req.url).searchParams.get("topic");
    const dataId =
      body.data?.id ||
      new URL(req.url).searchParams.get("data.id") ||
      new URL(req.url).searchParams.get("id");

    if (topic !== "payment" || !dataId) {
      return NextResponse.json({ received: true });
    }

    const admin = createAdminClient();
    const { data: mpIntegration } = await admin
      .from("platform_integrations")
      .select("*")
      .eq("provider", "mercadopago")
      .maybeSingle();

    const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET || "";
    if (webhookSecret && !verifyMercadoPagoSignature(req, String(dataId), webhookSecret)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const accessToken =
      decryptSecret(mpIntegration?.encrypted_secrets) ||
      process.env.MERCADOPAGO_ACCESS_TOKEN ||
      "";

    if (!accessToken) {
      return NextResponse.json({ error: "Mercado Pago not configured" }, { status: 500 });
    }

    // Consult official Mercado Pago API
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!mpRes.ok) {
      return NextResponse.json({ error: "Failed to verify payment" }, { status: 502 });
    }

    const payment = await mpRes.json();
    const tenantId: string | undefined = payment.external_reference;
    if (!tenantId) {
      return NextResponse.json({ received: true });
    }

    const statusMap: Record<string, string> = {
      approved: "approved",
      pending: "pending",
      in_process: "pending",
      rejected: "rejected",
      cancelled: "cancelled",
      refunded: "cancelled",
      charged_back: "cancelled",
    };

    const mappedStatus = statusMap[payment.status] || "pending";
    const externalPaymentId = String(payment.id);

    // Idempotency check
    const { data: existingPayment } = await admin
      .from("payments")
      .select("id, status")
      .eq("external_payment_id", externalPaymentId)
      .maybeSingle();

    if (existingPayment?.status === "approved") {
      return NextResponse.json({ received: true, idempotent: true });
    }

    const now = new Date().toISOString();

    await admin.from("payments").upsert(
      {
        tenant_id: tenantId,
        external_payment_id: externalPaymentId,
        provider: "mercadopago",
        amount: Number(payment.transaction_amount || 0),
        currency: payment.currency_id || "BRL",
        status: mappedStatus,
        raw_status: payment.status,
        paid_at: mappedStatus === "approved" ? now : null,
        metadata: {
          payment_method_id: payment.payment_method_id,
          payment_type_id: payment.payment_type_id,
        },
        updated_at: now,
      },
      { onConflict: "external_payment_id" }
    );

    if (mappedStatus === "approved") {
      await admin
        .from("tenants")
        .update({
          account_status: "active",
          activation_status: "active",
          activated_at: now,
          activation_type: "mercadopago",
          payment_status: "approved",
          payment_id: externalPaymentId,
          updated_at: now,
        })
        .eq("id", tenantId);

      await admin
        .from("subscriptions")
        .update({ status: "active", activated_at: now, updated_at: now })
        .eq("tenant_id", tenantId);
    } else {
      await admin
        .from("tenants")
        .update({ payment_status: mappedStatus, updated_at: now })
        .eq("id", tenantId);
    }

    return NextResponse.json({ received: true, status: mappedStatus });
  } catch (err) {
    console.error("Mercado Pago webhook error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
