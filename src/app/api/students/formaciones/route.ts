import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

/** Sugerencias de autocompletado: formaciones distintas que esta escuela ya usó en algún
 * alumno (activo o no), para que cargar una nueva reutilice el mismo texto en vez de crear
 * una variante por typo ("Taichi" vs "Tai Chi"). No es un catálogo cerrado — el campo sigue
 * siendo texto libre, esto solo alimenta el <datalist> del formulario. */
export async function GET() {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const rows = await prisma.studentFormacion.findMany({
    where: { student: { adminId: session.adminId } },
    select: { formacion: true },
    distinct: ["formacion"],
    orderBy: { formacion: "asc" },
  });

  return NextResponse.json({ formaciones: rows.map((r) => r.formacion) });
}
