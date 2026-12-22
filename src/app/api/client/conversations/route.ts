import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActiveTenantAccess } from "@/lib/trial";

export async function GET(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const tenantId = auth.profile.tenant_id;
  const conversationId = new URL(req.url).searchParams.get("conversationId");

  if (conversationId) {
    const { data: messages } = await admin
      .from("messages")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    return NextResponse.json({ messages: messages ?? [] });
  }

  const { data: conversations } = await admin
    .from("conversations")
    .select("*, contacts(name, phone)")
    .eq("tenant_id", tenantId)
    .order("last_message_at", { ascending: false });

  return NextResponse.json({ conversations: conversations ?? [] });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const admin = createAdminClient();
  const tenantId = auth.profile.tenant_id;

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.ai_paused === "boolean") updates.ai_paused = body.ai_paused;
  if (body.status) updates.status = body.status;
  if (typeof body.internal_notes === "string") updates.internal_notes = body.internal_notes;

  await admin
    .from("conversations")
    .update(updates)
    .eq("id", body.conversationId)
    .eq("tenant_id", tenantId);

  return NextResponse.json({ success: true });
}
