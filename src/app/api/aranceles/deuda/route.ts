import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getStudentsDebt } from "@/lib/aranceles-server";

export async function GET() {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const deuda = await getStudentsDebt(session.adminId);
  return NextResponse.json({ deuda });
}
