import { NextResponse } from "next/server";
import { getAuthenticatedProfile, getTenantAccessStatus } from "@/lib/trial";

export async function GET() {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  if (profile.role === "master_admin") {
    return NextResponse.json({
      profile,
      access: {
        allowed: true,
        reason: "active",
        accountStatus: "active",
        activationStatus: "active",
        serverNow: new Date().toISOString(),
        remainingMs: 0,
      },
    });
  }

  if (!profile.tenant_id) {
    return NextResponse.json({ error: "Estabelecimento não encontrado" }, { status: 404 });
  }

  const access = await getTenantAccessStatus(profile.tenant_id);
  return NextResponse.json({ profile, access });
}
