import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireItineranciaAccess } from "@/lib/itinerancia-access";
import { isItineranciasOpen, isItineranciasSchool, itineranciaRequiresLocation } from "@/lib/itinerancias";
import { toArgentinaISODate } from "@/lib/time";

export async function GET(request: NextRequest) {
  const adminId = request.nextUrl.searchParams.get("adminId");
  if (!adminId) {
    return NextResponse.json({ error: "Falta adminId" }, { status: 400 });
  }

  const access = await requireItineranciaAccess(adminId);
  if (access instanceof NextResponse) return access;

  const admin = await prisma.admin.findUnique({
    where: { id: adminId },
    select: { slug: true, latitude: true, longitude: true, attendanceRadiusMeters: true },
  });
  if (!isItineranciasSchool(admin?.slug) || !isItineranciasOpen()) {
    return NextResponse.json({ error: "Itinerancias no está disponible ahora" }, { status: 404 });
  }

  // Fecha de Argentina, no la del huso horario del server (típicamente UTC en producción) — mismo
  // criterio que el resto de las fechas sensibles a zona horaria en Itinerancias.
  const today = toArgentinaISODate(new Date());

  const [activities, students] = await Promise.all([
    prisma.itineranciaActivity.findMany({
      // period: null = todavía no se archivó (ver cierre de período) — una vez cerrada, deja
      // de mostrarse acá; el detalle sigue intacto en el panel admin ("Itinerancias anteriores").
      // date >= hoy: una actividad ya pasada no tiene sentido ofrecerla para inscribirse, aunque
      // el período todavía no se haya cerrado a mano.
      where: { adminId, period: null, date: { gte: today } },
      include: {
        studentRegistrations: { select: { studentId: true } },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.student.findMany({
      where: { adminId, active: true },
      select: { id: true, firstName: true, lastName: true, photoUrl: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
  ]);

  return NextResponse.json({
    activities: activities.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      category: a.category,
      location: a.location,
      requiresLocation: itineranciaRequiresLocation(admin!, a.location),
      date: a.date,
      startTime: a.startTime,
      endTime: a.endTime,
      registeredStudentIds: a.studentRegistrations.map((r) => r.studentId),
    })),
    students,
  });
}
