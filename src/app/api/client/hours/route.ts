import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActiveTenantAccess } from "@/lib/trial";

export async function GET() {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const [{ data: hours }, { data: settings }] = await Promise.all([
    admin
      .from("business_hours")
      .select("*")
      .eq("tenant_id", auth.profile.tenant_id)
      .order("day_of_week", { ascending: true }),
    admin
      .from("tenant_settings")
      .select("is_24_hours, timezone")
      .eq("tenant_id", auth.profile.tenant_id)
      .maybeSingle(),
  ]);

  return NextResponse.json({ hours: hours ?? [], is24Hours: settings?.is_24_hours ?? false });
}

export async function PUT(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const admin = createAdminClient();
  const tenantId = auth.profile.tenant_id;

  await admin
    .from("tenant_settings")
    .update({ is_24_hours: Boolean(body.is24Hours), updated_at: new Date().toISOString() })
    .eq("tenant_id", tenantId);

  if (Array.isArray(body.hours)) {
    for (const h of body.hours) {
      await admin
        .from("business_hours")
        .update({
          is_open: Boolean(h.is_open),
          periods: h.periods ?? [],
          updated_at: new Date().toISOString(),
        })
        .eq("id", h.id)
        .eq("tenant_id", tenantId);
    }
  }

  return NextResponse.json({ success: true });
}
