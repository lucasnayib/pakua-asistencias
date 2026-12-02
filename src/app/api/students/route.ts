import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { studentCreateSchema } from "@/lib/validations";
import { saveStudentPhoto, UploadError } from "@/lib/upload";
import { getSession, requireAdmin } from "@/lib/auth";
import { requireSchoolAccess } from "@/lib/school-access";
import { logChange } from "@/lib/audit";
import { autoEnrollByFormaciones } from "@/lib/aranceles-server";
import { compareByGraduacionDesc } from "@/lib/graduacion-rank";
import { esSoloGym } from "@/lib/validations";

const studentInclude = {
  orientadores: {
    include: { orientador: true },
    orderBy: { createdAt: "asc" as const },
    take: 1,
  },
  formaciones: true,
  graduationHistory: {
    orderBy: [{ authorizedAt: "desc" as const }, { createdAt: "desc" as const }],
  },
};

type StudentWithRelations = {
  orientadores: { orientador: unknown }[];
  formaciones: { formacion: string }[];
  graduationHistory: { id: string; graduacion: string; authorizedAt: string | null; delivered: boolean; deliveredAt: string | null; createdAt: Date }[];
} & Record<string, unknown>;

function toStudentResponse(student: StudentWithRelations) {
  const { orientadores, formaciones, graduationHistory, ...rest } = student;
  return {
    ...rest,
    orientador: orientadores[0]?.orientador ?? null,
    formaciones: formaciones.map((f) => f.formacion),
    graduationHistory: graduationHistory.map((h) => ({
      id: h.id,
      graduacion: h.graduacion,
      authorizedAt: h.authorizedAt,
      delivered: h.delivered,
      deliveredAt: h.deliveredAt,
      createdAt: h.createdAt,
    })),
  };
}

export async function GET(request: NextRequest) {
  // Con sesión de admin, se usa el tenant de la sesión. Sin sesión (páginas públicas de
  // check-in / historial), se exige adminId como query param — validado con requireSchoolAccess.
  const session = await getSession();
  const adminId = session?.adminId ?? request.nextUrl.searchParams.get("adminId");
  if (!adminId) {
    return NextResponse.json({ error: "Falta adminId" }, { status: 400 });
  }

  const access = await requireSchoolAccess(adminId);
  if (access instanceof NextResponse) return access;

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const includeInactive = request.nextUrl.searchParams.get("includeInactive") === "1";
  const onlyInactive = request.nextUrl.searchParams.get("onlyInactive") === "1";

  const [students, inactiveCount] = await Promise.all([
    prisma.student.findMany({
      where: {
        adminId,
        ...(onlyInactive ? { active: false } : includeInactive ? {} : { active: true }),
        ...(search
          ? {
              OR: [
                { firstName: { contains: search } },
                { lastName: { contains: search } },
              ],
            }
          : {}),
      },
      include: studentInclude,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.student.count({ where: { adminId, active: false } }),
  ]);

  // De mayor a menor graduación (sin graduación = Cinto Blanco); ver compareByGraduacionDesc
  // para el criterio de desempate dentro de un mismo rank.
  students.sort(compareByGraduacionDesc);

  return NextResponse.json({ students: students.map(toStudentResponse), inactiveCount });
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const formData = await request.formData();
  const parsed = studentCreateSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    formaciones: formData.getAll("formaciones").map(String),
    graduacion: formData.get("graduacion") || null,
    evaluationDate: formData.get("evaluationDate") || null,
    graduacionDelivered: formData.get("graduacionDelivered") === "true",
    graduacionDeliveredAt: formData.get("graduacionDeliveredAt") || null,
    dni: formData.get("dni") || null,
    birthDate: formData.get("birthDate") || null,
    orientadorId: formData.get("orientadorId") || null,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }

  const { orientadorId: rawOrientadorId, formaciones, ...studentData } = parsed.data;
  // A los alumnos de Gym (y solo de Gym — ver esSoloGym) no se les asigna orientador, sin
  // importar lo que haya llegado en el formulario.
  const orientadorId = esSoloGym(formaciones) ? null : rawOrientadorId;
  if (orientadorId) {
    const orientador = await prisma.orientador.findUnique({ where: { id: orientadorId, adminId: session.adminId } });
    if (!orientador) {
      return NextResponse.json({ error: "Orientador no encontrado" }, { status: 400 });
    }
  }

  const photo = formData.get("photo");
  let photoUrl: string | undefined;
  if (photo instanceof File && photo.size > 0) {
    try {
      photoUrl = await saveStudentPhoto(photo);
    } catch (error) {
      if (error instanceof UploadError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }
  }

  const student = await prisma.student.create({
    data: {
      ...studentData,
      photoUrl,
      adminId: session.adminId,
      ...(orientadorId ? { orientadores: { create: { orientadorId } } } : {}),
      ...(formaciones.length > 0 ? { formaciones: { create: formaciones.map((formacion) => ({ formacion })) } } : {}),
    },
    include: studentInclude,
  });

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "CREATE_STUDENT",
    entity: "Student",
    entityId: student.id,
    detail: `${student.firstName} ${student.lastName}`,
  });

  // Si alguna formación cargada coincide con un tipo de arancel ya existente (Yoga, Arte
  // Marcial, etc.), anotarlo solo — ver src/lib/aranceles-server.ts.
  await autoEnrollByFormaciones(student.id, session.adminId, formaciones);

  return NextResponse.json({ student: toStudentResponse(student) }, { status: 201 });
}
