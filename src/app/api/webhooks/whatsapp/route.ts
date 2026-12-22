import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getTenantAccessStatus } from "@/lib/trial";
import { generateHumanizedAIReply } from "@/lib/ai-engine";
import { decryptSecret } from "@/lib/encryption";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const event = body.event;
    const instanceName = body.instance;

    if (!instanceName) {
      return NextResponse.json({ received: true });
    }

    const admin = createAdminClient();
    const { data: instance } = await admin
      .from("whatsapp_instances")
      .select("tenant_id, instance_name")
      .eq("instance_name", instanceName)
      .maybeSingle();

    if (!instance) {
      return NextResponse.json({ received: true });
    }

    const tenantId = instance.tenant_id;

    if (event === "connection.update" || event === "CONNECTION_UPDATE") {
      const state = body.data?.state === "open" ? "connected" : "disconnected";
      await admin
        .from("whatsapp_instances")
        .update({ status: state, updated_at: new Date().toISOString() })
        .eq("tenant_id", tenantId);
      return NextResponse.json({ received: true });
    }

    if (event !== "messages.upsert" && event !== "MESSAGES_UPSERT") {
      return NextResponse.json({ received: true });
    }

    const msgData = body.data;
    if (!msgData || msgData.key?.fromMe) {
      return NextResponse.json({ received: true });
    }

    const externalMessageId = msgData.key?.id;
    const remoteJid: string = msgData.key?.remoteJid || "";
    const phone = remoteJid.replace(/@.*/, "");
    const text =
      msgData.message?.conversation ||
      msgData.message?.extendedTextMessage?.text ||
      "";

    if (!phone || !text) {
      return NextResponse.json({ received: true });
    }

    // Deduplicate webhook
    if (externalMessageId) {
      const { error: dupError } = await admin.from("whatsapp_webhooks").insert({
        tenant_id: tenantId,
        event_type: event,
        external_message_id: externalMessageId,
        payload: body,
        processed: true,
      });
      if (dupError) {
        return NextResponse.json({ received: true, duplicate: true });
      }
    }

    // CRITICAL: Verify trial/activation on backend before AI processing
    const access = await getTenantAccessStatus(tenantId);
    if (!access.allowed) {
      return NextResponse.json({ received: true, blocked: access.reason });
    }

    // Upsert contact
    const { data: contact } = await admin
      .from("contacts")
      .upsert(
        {
          tenant_id: tenantId,
          phone,
          name: msgData.pushName || phone,
          last_interaction_at: new Date().toISOString(),
        },
        { onConflict: "tenant_id,phone" }
      )
      .select("id")
      .single();

    if (!contact) return NextResponse.json({ received: true });

    // Find or create active conversation
    let { data: conversation } = await admin
      .from("conversations")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("contact_id", contact.id)
      .neq("status", "closed")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!conversation) {
      const { data: newConv } = await admin
        .from("conversations")
        .insert({
          tenant_id: tenantId,
          contact_id: contact.id,
          status: "ai_active",
          ai_paused: false,
        })
        .select("*")
        .single();
      conversation = newConv;
    }

    if (!conversation) return NextResponse.json({ received: true });

    // Save incoming message
    await admin.from("messages").insert({
      tenant_id: tenantId,
      conversation_id: conversation.id,
      sender_type: "client",
      content: text,
      external_id: externalMessageId,
    });

    // If AI is paused or human is handling, do not auto-reply
    if (conversation.ai_paused || conversation.status === "human_active") {
      return NextResponse.json({ received: true, aiPaused: true });
    }

    const aiResult = await generateHumanizedAIReply({
      tenantId,
      conversationId: conversation.id,
      incomingMessage: text,
    });

    // Send reply via Evolution API
    const { data: evoIntegration } = await admin
      .from("platform_integrations")
      .select("*")
      .eq("provider", "evolution_api")
      .maybeSingle();

    const baseUrl = (evoIntegration?.config?.base_url || process.env.EVOLUTION_API_URL || "").replace(/\/$/, "");
    const apiKey = decryptSecret(evoIntegration?.encrypted_secrets) || process.env.EVOLUTION_API_KEY || "";

    if (baseUrl && apiKey) {
      await fetch(`${baseUrl}/message/sendText/${instanceName}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: apiKey },
        body: JSON.stringify({ number: phone, text: aiResult.reply }),
      });
    }

    await admin.from("messages").insert({
      tenant_id: tenantId,
      conversation_id: conversation.id,
      sender_type: "ai",
      content: aiResult.reply,
      response_time_ms: aiResult.responseTimeMs,
    });

    if (aiResult.handoffRequested) {
      await admin
        .from("conversations")
        .update({ status: "waiting_human", ai_paused: true })
        .eq("id", conversation.id);

      await admin.from("human_handoffs").insert({
        tenant_id: tenantId,
        conversation_id: conversation.id,
        reason: "Solicitado pela IA durante o atendimento",
      });
    }

    return NextResponse.json({ received: true, replied: true });
  } catch (err) {
    console.error("WhatsApp webhook error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
