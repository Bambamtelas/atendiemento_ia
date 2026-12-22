import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireMasterAdmin } from "@/lib/trial";

export async function GET() {
  const adminProfile = await requireMasterAdmin();
  if (!adminProfile) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const admin = createAdminClient();
  const [{ count: totalUsers }, { data: tenants }, { data: payments }] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "client"),
    admin
      .from("tenants")
      .select("id, name, owner_name, email, whatsapp, account_status, activation_status, payment_status, trial_expires_at, created_at, deleted_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    admin.from("payments").select("amount, status, paid_at, created_at"),
  ]);

  const list = tenants ?? [];
  const now = Date.now();

  const inTrial = list.filter(
    (t) => t.account_status === "trial" && new Date(t.trial_expires_at).getTime() > now
  ).length;
  const expired = list.filter(
    (t) =>
      t.account_status === "expired" ||
      (t.account_status === "trial" && new Date(t.trial_expires_at).getTime() <= now)
  ).length;
  const activated = list.filter((t) => t.activation_status === "active").length;
  const awaitingPayment = list.filter((t) => t.payment_status === "awaiting_payment").length;

  const payList = payments ?? [];
  const approvedPayments = payList.filter((p) => p.status === "approved");
  const pendingPayments = payList.filter((p) => p.status === "pending" || p.status === "awaiting_payment");
  const totalRevenue = approvedPayments.reduce((acc, p) => acc + Number(p.amount || 0), 0);

  return NextResponse.json({
    metrics: {
      totalUsers: totalUsers ?? 0,
      totalEstablishments: list.length,
      inTrial,
      expired,
      activated,
      awaitingPayment,
      approvedPaymentsCount: approvedPayments.length,
      pendingPaymentsCount: pendingPayments.length,
      totalRevenue,
    },
    recentClients: list.slice(0, 8),
  });
}
