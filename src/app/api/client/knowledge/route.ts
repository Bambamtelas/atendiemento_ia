import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActiveTenantAccess } from "@/lib/trial";

export async function GET() {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const tenantId = auth.profile.tenant_id;

  const [{ data: services }, { data: products }, { data: knowledge }] = await Promise.all([
    admin.from("services").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }),
    admin.from("products").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }),
    admin.from("knowledge_base").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }),
  ]);

  return NextResponse.json({
    services: services ?? [],
    products: products ?? [],
    knowledge: knowledge ?? [],
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const admin = createAdminClient();
  const tenantId = auth.profile.tenant_id;

  if (body.type === "service") {
    const { data, error } = await admin
      .from("services")
      .insert({
        tenant_id: tenantId,
        name: body.name,
        description: body.description,
        price: body.price ? Number(body.price) : null,
        duration_minutes: body.duration_minutes ? Number(body.duration_minutes) : null,
      })
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ item: data });
  }

  if (body.type === "product") {
    const unlimitedStock = body.unlimited_stock !== false;
    const { data, error } = await admin
      .from("products")
      .insert({
        tenant_id: tenantId,
        name: body.name,
        description: body.description,
        price: body.price ? Number(body.price) : null,
        unlimited_stock: unlimitedStock,
        stock_quantity: !unlimitedStock && body.stock_quantity !== "" && body.stock_quantity !== undefined
          ? Number(body.stock_quantity)
          : null,
      })
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ item: data });
  }

  const { data, error } = await admin
    .from("knowledge_base")
    .insert({
      tenant_id: tenantId,
      category: body.category || "faq",
      title: body.title,
      content: body.content,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ item: data });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireActiveTenantAccess();
  if (auth.error || !auth.profile?.tenant_id) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const type = searchParams.get("type");
  if (!id || !type) {
    return NextResponse.json({ error: "Parâmetros inválidos" }, { status: 400 });
  }

  const table =
    type === "service" ? "services" : type === "product" ? "products" : "knowledge_base";
  const admin = createAdminClient();
  await admin.from(table).delete().eq("id", id).eq("tenant_id", auth.profile.tenant_id);

  return NextResponse.json({ success: true });
}
