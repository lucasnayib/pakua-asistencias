import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { requireItineranciaAdminAccess } from "@/lib/itinerancias";
import { buildStudentsExcelBuffer } from "@/lib/export/students-excel";
import { buildItineranciaPlanillaPdfBuffer } from "@/lib/export/itinerancia-planilla-pdf";
import { buildItineranciaCompensatorioExcelBuffer } from "@/lib/export/itinerancia-compensatorio-excel";
import { buildItineranciaCursoExcelBuffer } from "@/lib/export/itinerancia-curso-excel";
import { planillaFormatForCategory } from "@/lib/itinerancia-planilla";
import { logChange } from "@/lib/audit";
import { slugify } from "@/lib/slug";

const CATEGORY_LABELS: Record<string, string> = {
  EVALUACION: "Evaluación",
  SEMINARIO: "Seminario",
  CURSO: "Curso",
  COMPENSATORIOS: "Compensatorios",
  CLASES_ESPECIALES: "Clases Especiales",
};

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const denied = await requireItineranciaAdminAccess(session.adminId);
  if (denied) return denied;

  const { id } = await params;
  const activity = await prisma.itineranciaActivity.findUnique({
    where: { id, adminId: session.adminId },
    include: {
      studentRegistrations: {
        include: {
          student: {
            include: {
              orientadores: { include: { orientador: true }, orderBy: { createdAt: "asc" }, take: 1 },
              formaciones: true,
            },
          },
        },
        orderBy: { student: { lastName: "asc" } },
      },
    },
  });
  if (!activity) {
    return NextResponse.json({ error: "Actividad no encontrada" }, { status: 404 });
  }

  const registrations = activity.studentRegistrations;

  function toExportRow(r: (typeof registrations)[number]) {
    const orientador = r.student.orientadores[0]?.orientador;
    return {
      firstName: r.student.firstName,
      lastName: r.student.lastName,
      formaciones: r.student.formaciones.map((f) => f.formacion),
      graduacion: r.student.graduacion,
      evaluationDate: r.student.evaluationDate,
      graduacionDelivered: r.student.graduacionDelivered,
      dni: r.student.dni,
      birthDate: r.student.birthDate,
      orientadorName: orientador ? `${orientador.lastName}, ${orientador.firstName}` : null,
      active: r.student.active,
    };
  }

  const format = request.nextUrl.searchParams.get("format");
  const isPlanilla = format === "planilla";
  // Qué plantilla de planilla le corresponde a esta actividad según su categoría — ver
  // src/lib/itinerancia-planilla.ts. Evaluación sigue con la grilla PDF de siempre;
  // Compensatorios/Seminario tienen su propia tabla PDF; Curso/Clases Especiales usan una
  // plantilla Excel en vez de PDF.
  const planillaFormat = planillaFormatForCategory(activity.category);

  // El Excel "roster" sigue listando a todos los inscriptos (sirve como control de quién se
  // anotó); la planilla evaluatoria, en cambio, es la que se usa en el evento para evaluar —
  // solo tiene sentido con los alumnos que efectivamente se presentaron (marcaron asistencia).
  const rows = isPlanilla
    ? registrations.filter((r) => r.attendedAt !== null).map(toExportRow)
    : registrations.map(toExportRow);

  // Esta exportación es el roster de inscriptos a UNA actividad puntual, no el listado de
  // alumnos de la escuela — el historial de graduaciones no aplica acá, por eso va vacío.
  let buffer: Buffer;
  let filename: string;
  let contentType: string;
  if (!isPlanilla) {
    buffer = await buildStudentsExcelBuffer(rows, []);
    filename = `itinerancia_${slugify(activity.title)}.xlsx`;
    contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  } else if (planillaFormat === "xlsx-curso") {
    buffer = await buildItineranciaCursoExcelBuffer(rows, activity.date, activity.title, activity.maestroItinerante);
    filename = `planilla_${slugify(activity.title)}.xlsx`;
    contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  } else if (planillaFormat === "xlsx-compensatorio") {
    const title = `ASISTENCIAS DE ${(CATEGORY_LABELS[activity.category] ?? activity.category).toUpperCase()}`;
    buffer = await buildItineranciaCompensatorioExcelBuffer(
      rows,
      activity.date,
      title,
      activity.title,
      activity.maestroItinerante
    );
    filename = `planilla_${slugify(activity.title)}.xlsx`;
    contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  } else {
    buffer = await buildItineranciaPlanillaPdfBuffer(rows, activity.date);
    filename = `planilla_${slugify(activity.title)}.pdf`;
    contentType = "application/pdf";
  }

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "EXPORT_ITINERANCIA_REGISTRATIONS",
    entity: "ItineranciaActivity",
    entityId: activity.id,
    detail: `${activity.title} (${rows.length} ${isPlanilla ? "presentes" : "inscriptos"})`,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
