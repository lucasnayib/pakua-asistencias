import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { buildStudentsExcelBuffer } from "@/lib/export/students-excel";
import { logChange } from "@/lib/audit";
import { toArgentinaISODate } from "@/lib/time";

export async function GET() {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const students = await prisma.student.findMany({
    where: { adminId: session.adminId },
    include: {
      orientadores: {
        include: { orientador: true },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
      formaciones: true,
      graduationHistory: {
        orderBy: [{ authorizedAt: "desc" }, { createdAt: "desc" }],
      },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  const rows = students.map((s) => {
    const orientador = s.orientadores[0]?.orientador;
    return {
      ...s,
      formaciones: s.formaciones.map((f) => f.formacion),
      orientadorName: orientador ? `${orientador.lastName}, ${orientador.firstName}` : null,
    };
  });

  const historyRows = students.flatMap((s) =>
    s.graduationHistory.map((h) => ({
      studentFirstName: s.firstName,
      studentLastName: s.lastName,
      graduacion: h.graduacion,
      authorizedAt: h.authorizedAt,
      delivered: h.delivered,
      deliveredAt: h.deliveredAt,
    }))
  );

  const buffer = await buildStudentsExcelBuffer(rows, historyRows);
  const filename = `alumnos_${toArgentinaISODate(new Date())}.xlsx`;

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "EXPORT_STUDENTS",
    entity: "Student",
    detail: `${filename} (${students.length} alumnos)`,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
