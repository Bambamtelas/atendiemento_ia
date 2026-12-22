import { redirect } from "next/navigation";
import { getAuthenticatedProfile, getTenantAccessStatus } from "@/lib/trial";
import { createAdminClient } from "@/lib/supabase/server";
import { ClientSidebar } from "@/components/ClientSidebar";
import { TrialCountdownBanner } from "@/components/TrialCountdownBanner";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    redirect("/login");
  }

  if (profile.role === "master_admin") {
    redirect("/master");
  }

  if (!profile.tenant_id) {
    redirect("/login");
  }

  const access = await getTenantAccessStatus(profile.tenant_id);
  const admin = createAdminClient();
  const { data: pricingRow } = await admin
    .from("platform_settings")
    .select("value")
    .eq("key", "pricing")
    .maybeSingle();

  const activationPrice = Number(pricingRow?.value?.activation_price ?? 69.9);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <ClientSidebar tenantName={access.tenantName || "Meu Estabelecimento"} />
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <div className="border-b border-slate-200 bg-white/80 p-4 backdrop-blur-sm sm:px-6">
          <TrialCountdownBanner
            reason={access.reason}
            serverNow={access.serverNow}
            trialExpiresAt={access.trialExpiresAt}
            activationPrice={activationPrice}
          />
        </div>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
