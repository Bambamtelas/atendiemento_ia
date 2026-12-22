import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActiveTenantAccess } from "@/lib/trial";

export async function GET() {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const { data: tenant } = await admin
    .from("tenants")
    .select(
      "id, name, owner_name, whatsapp, email, category, description, address, city, state, instagram, website, payment_methods, commercial_info, onboarding_completed"
    )
    .eq("id", auth.profile.tenant_id)
    .single();

  return NextResponse.json({ tenant });
}

export async function PUT(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const admin = createAdminClient();

  const { error } = await admin
    .from("tenants")
    .update({
      name: body.name,
      owner_name: body.owner_name,
      category: body.category,
      description: body.description,
      address: body.address,
      city: body.city,
      state: body.state,
      whatsapp: body.whatsapp,
      instagram: body.instagram,
      website: body.website,
      payment_methods: body.payment_methods,
      commercial_info: body.commercial_info,
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", auth.profile.tenant_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
