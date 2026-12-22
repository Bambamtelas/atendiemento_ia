import { createClient, createAdminClient } from "@/lib/supabase/server";

export interface TenantAccessStatus {
  allowed: boolean;
  reason: "active" | "trial_active" | "trial_expired" | "blocked" | "suspended" | "deleted" | "not_found";
  accountStatus: string;
  activationStatus: string;
  trialStartedAt: string | null;
  trialExpiresAt: string | null;
  serverNow: string;
  remainingMs: number;
  tenantId: string | null;
  tenantName: string | null;
}

export async function getTenantAccessStatus(tenantId: string): Promise<TenantAccessStatus> {
  const admin = createAdminClient();
  const { data: tenant, error } = await admin
    .from("tenants")
    .select(
      "id, name, account_status, activation_status, trial_started_at, trial_expires_at, deleted_at"
    )
    .eq("id", tenantId)
    .single();

  const serverNowDate = new Date();
  const serverNow = serverNowDate.toISOString();

  if (error || !tenant || tenant.deleted_at) {
    return {
      allowed: false,
      reason: tenant?.deleted_at ? "deleted" : "not_found",
      accountStatus: tenant?.account_status ?? "deleted",
      activationStatus: tenant?.activation_status ?? "revoked",
      trialStartedAt: null,
      trialExpiresAt: null,
      serverNow,
      remainingMs: 0,
      tenantId: tenant?.id ?? null,
      tenantName: tenant?.name ?? null,
    };
  }

  if (tenant.account_status === "blocked") {
    return {
      allowed: false,
      reason: "blocked",
      accountStatus: tenant.account_status,
      activationStatus: tenant.activation_status,
      trialStartedAt: tenant.trial_started_at,
      trialExpiresAt: tenant.trial_expires_at,
      serverNow,
      remainingMs: 0,
      tenantId: tenant.id,
      tenantName: tenant.name,
    };
  }

  if (tenant.account_status === "suspended" || tenant.activation_status === "suspended") {
    return {
      allowed: false,
      reason: "suspended",
      accountStatus: tenant.account_status,
      activationStatus: tenant.activation_status,
      trialStartedAt: tenant.trial_started_at,
      trialExpiresAt: tenant.trial_expires_at,
      serverNow,
      remainingMs: 0,
      tenantId: tenant.id,
      tenantName: tenant.name,
    };
  }

  if (tenant.activation_status === "active" && tenant.account_status === "active") {
    return {
      allowed: true,
      reason: "active",
      accountStatus: tenant.account_status,
      activationStatus: tenant.activation_status,
      trialStartedAt: tenant.trial_started_at,
      trialExpiresAt: tenant.trial_expires_at,
      serverNow,
      remainingMs: 0,
      tenantId: tenant.id,
      tenantName: tenant.name,
    };
  }

  const expiresAt = tenant.trial_expires_at ? new Date(tenant.trial_expires_at).getTime() : 0;
  const remainingMs = Math.max(0, expiresAt - serverNowDate.getTime());

  if (remainingMs > 0) {
    return {
      allowed: true,
      reason: "trial_active",
      accountStatus: tenant.account_status,
      activationStatus: tenant.activation_status,
      trialStartedAt: tenant.trial_started_at,
      trialExpiresAt: tenant.trial_expires_at,
      serverNow,
      remainingMs,
      tenantId: tenant.id,
      tenantName: tenant.name,
    };
  }

  // Trial expired — persist expired status in DB if still marked 'trial'
  if (tenant.account_status === "trial") {
    await admin
      .from("tenants")
      .update({ account_status: "expired", updated_at: serverNow })
      .eq("id", tenant.id);
  }

  return {
    allowed: false,
    reason: "trial_expired",
    accountStatus: "expired",
    activationStatus: tenant.activation_status,
    trialStartedAt: tenant.trial_started_at,
    trialExpiresAt: tenant.trial_expires_at,
    serverNow,
    remainingMs: 0,
    tenantId: tenant.id,
    tenantName: tenant.name,
  };
}

export async function getAuthenticatedProfile() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, tenant_id, full_name, email, whatsapp, role")
    .eq("id", user.id)
    .single();

  return profile;
}

export async function requireMasterAdmin() {
  const profile = await getAuthenticatedProfile();
  if (!profile || profile.role !== "master_admin") {
    return null;
  }
  return profile;
}

export async function requireActiveTenantAccess() {
  const profile = await getAuthenticatedProfile();
  if (!profile || !profile.tenant_id) {
    return { error: "Unauthorized", status: 401 as const, profile: null, access: null };
  }

  const access = await getTenantAccessStatus(profile.tenant_id);
  if (!access.allowed) {
    return {
      error: "Trial expired or account blocked",
      status: 403 as const,
      profile,
      access,
    };
  }

  return { error: null, status: 200 as const, profile, access };
}
