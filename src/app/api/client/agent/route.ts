import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActiveTenantAccess } from "@/lib/trial";
import { generateHumanizedAIReply } from "@/lib/ai-engine";

export async function GET() {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const [{ data: agent }, { data: promptRow }] = await Promise.all([
    admin.from("ai_agents").select("*").eq("tenant_id", auth.profile.tenant_id).maybeSingle(),
    admin
      .from("ai_prompts")
      .select("custom_prompt, version")
      .eq("tenant_id", auth.profile.tenant_id)
      .eq("is_current", true)
      .maybeSingle(),
  ]);

  return NextResponse.json({ agent, customPrompt: promptRow?.custom_prompt || "" });
}

export async function PUT(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const admin = createAdminClient();
  const tenantId = auth.profile.tenant_id;

  const { data: agent } = await admin
    .from("ai_agents")
    .update({
      agent_name: body.agent_name,
      personality: body.personality,
      tone: body.tone,
      formality: body.formality,
      objective: body.objective,
      info_to_collect: body.info_to_collect,
      rules: body.rules,
      restrictions: body.restrictions,
      handoff_situations: body.handoff_situations,
      is_active: Boolean(body.is_active),
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .select("id")
    .single();

  if (agent && typeof body.custom_prompt === "string") {
    await admin
      .from("ai_prompts")
      .update({ is_current: false })
      .eq("tenant_id", tenantId)
      .eq("is_current", true);

    await admin.from("ai_prompts").insert({
      tenant_id: tenantId,
      agent_id: agent.id,
      custom_prompt: body.custom_prompt,
      is_current: true,
    });
  }

  return NextResponse.json({ success: true });
}

// Test AI Agent endpoint
export async function POST(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { message } = await req.json();
  if (!message || typeof message !== "string") {
    return NextResponse.json({ error: "Mensagem inválida" }, { status: 400 });
  }

  const result = await generateHumanizedAIReply({
    tenantId: auth.profile.tenant_id,
    incomingMessage: message,
  });

  return NextResponse.json(result);
}
