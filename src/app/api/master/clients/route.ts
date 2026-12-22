import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireMasterAdmin } from "@/lib/trial";

export async function GET(req: NextRequest) {
  const adminProfile = await requireMasterAdmin();
  if (!adminProfile) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const filter = searchParams.get("filter") || "all";

  const admin = createAdminClient();
  const { data: tenants } = await admin
    .from("tenants")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const now = Date.now();
  let list = tenants ?? [];

  if (search) {
    list = list.filter(
      (t) =>
        t.name?.toLowerCase().includes(search) ||
        t.owner_name?.toLowerCase().includes(search) ||
        t.email?.toLowerCase().includes(search) ||
        t.whatsapp?.includes(search)
    );
  }

  if (filter === "trial") {
    list = list.filter(
      (t) => t.account_status === "trial" && new Date(t.trial_expires_at).getTime() > now
    );
  } else if (filter === "expired") {
    list = list.filter(
      (t) =>
        t.account_status === "expired" ||
        (t.account_status === "trial" && new Date(t.trial_expires_at).getTime() <= now)
    );
  } else if (filter === "awaiting_payment") {
    list = list.filter((t) => t.payment_status === "awaiting_payment");
  } else if (filter === "active") {
    list = list.filter((t) => t.activation_status === "active");
  } else if (filter === "blocked") {
    list = list.filter((t) => t.account_status === "blocked" || t.account_status === "suspended");
  }

  return NextResponse.json({ clients: list, serverNow: new Date().toISOString() });
}

export async function POST(req: NextRequest) {
  const adminProfile = await requireMasterAdmin();
  if (!adminProfile) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const body = await req.json();
  const { action, tenantId, hours, reason } = body;
  if (!action || !tenantId) {
    return NextResponse.json({ error: "Parâmetros inválidos" }, { status: 400 });
  }

  const admin = createAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();

  if (action === "extend_trial") {
    const addHours = Number(hours) || 24;
    const { data: tenant } = await admin
      .from("tenants")
      .select("trial_expires_at")
      .eq("id", tenantId)
      .single();

    const baseTime =
      tenant?.trial_expires_at && new Date(tenant.trial_expires_at).getTime() > now.getTime()
        ? new Date(tenant.trial_expires_at).getTime()
        : now.getTime();
    const newExpiresAt = new Date(baseTime + addHours * 60 * 60 * 1000).toISOString();

    await admin
      .from("tenants")
      .update({
        trial_expires_at: newExpiresAt,
        trial_extended_at: nowIso,
        account_status: "trial",
        updated_at: nowIso,
      })
      .eq("id", tenantId);

    await admin.from("trial_periods").insert({
      tenant_id: tenantId,
      started_at: nowIso,
      expires_at: newExpiresAt,
      extended_by: adminProfile.id,
      extension_hours: addHours,
      reason: reason || "Extensão administrativa",
    });

    await admin.from("admin_audit_logs").insert({
      admin_id: adminProfile.id,
      target_tenant_id: tenantId,
      action: "extend_trial",
      reason: reason || `Adicionadas ${addHours} horas de teste`,
      details: { addHours, newExpiresAt },
    });

    return NextResponse.json({ success: true, newExpiresAt });
  }

  if (action === "activate_manual") {
    await admin
      .from("tenants")
      .update({
        account_status: "active",
        activation_status: "active",
        activated_at: nowIso,
        activation_type: "manual",
        payment_status: "approved",
        updated_at: nowIso,
      })
      .eq("id", tenantId);

    await admin
      .from("subscriptions")
      .update({ status: "active", activated_at: nowIso, updated_at: nowIso })
      .eq("tenant_id", tenantId);

    await admin.from("admin_audit_logs").insert({
      admin_id: adminProfile.id,
      target_tenant_id: tenantId,
      action: "activate_manual",
      reason: reason || "Ativação manual pelo administrador",
    });

    return NextResponse.json({ success: true });
  }

  if (action === "block") {
    await admin
      .from("tenants")
      .update({ account_status: "blocked", updated_at: nowIso })
      .eq("id", tenantId);

    await admin.from("admin_audit_logs").insert({
      admin_id: adminProfile.id,
      target_tenant_id: tenantId,
      action: "block_client",
      reason: reason || "Bloqueio administrativo",
    });

    return NextResponse.json({ success: true });
  }

  if (action === "suspend") {
    await admin
      .from("tenants")
      .update({
        account_status: "suspended",
        activation_status: "suspended",
        updated_at: nowIso,
      })
      .eq("id", tenantId);

    await admin.from("admin_audit_logs").insert({
      admin_id: adminProfile.id,
      target_tenant_id: tenantId,
      action: "suspend_client",
      reason: reason || "Desativação administrativa",
    });

    return NextResponse.json({ success: true });
  }

  if (action === "delete_safe") {
    // Soft-delete tenant while preserving payments and audit logs
    await admin
      .from("tenants")
      .update({
        account_status: "deleted",
        activation_status: "revoked",
        deleted_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", tenantId);

    await admin.from("admin_audit_logs").insert({
      admin_id: adminProfile.id,
      target_tenant_id: tenantId,
      action: "delete_safe",
      reason: reason || "Exclusão segura pelo administrador",
    });

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
}
