import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { studentUpdateSchema } from "@/lib/validations";
import { deleteStudentPhoto, saveStudentPhoto, UploadError } from "@/lib/upload";
import { requireAdmin } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { autoEnrollByFormaciones } from "@/lib/aranceles-server";
import { esSoloGym } from "@/lib/validations";

type Params = { params: Promise<{ id: string }> };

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

export async function PATCH(request: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const { id } = await params;
  const existing = await prisma.student.findUnique({
    where: { id, adminId: session.adminId },
    include: { formaciones: { select: { formacion: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Alumno no encontrado" }, { status: 404 });
  }

  const formData = await request.formData();
  const rawActive = formData.get("active");
  // "formacionesTouched" distingue "no se tocó este campo" (otros diálogos solo patchean
  // graduación/foto/etc., nunca mandan esta clave) de "se mandó la lista completa, aunque
  // quede vacía" (StudentFormDialog, que siempre la manda) — getAll() solo no alcanza porque
  // devuelve [] en ambos casos.
  const formacionesTouched = formData.has("formacionesTouched");
  const rawGraduacion = formData.get("graduacion");
  const rawEvaluationDate = formData.get("evaluationDate");
  const rawGraduacionDelivered = formData.get("graduacionDelivered");
  const rawGraduacionDeliveredAt = formData.get("graduacionDeliveredAt");
  const rawDni = formData.get("dni");
  const rawBirthDate = formData.get("birthDate");
  const rawOrientadorId = formData.get("orientadorId");
  const parsed = studentUpdateSchema.safeParse({
    firstName: formData.get("firstName") ?? undefined,
    lastName: formData.get("lastName") ?? undefined,
    formaciones: formacionesTouched ? formData.getAll("formaciones").map(String) : undefined,
    graduacion: rawGraduacion === null ? undefined : rawGraduacion || null,
    evaluationDate: rawEvaluationDate === null ? undefined : rawEvaluationDate || null,
    graduacionDelivered: rawGraduacionDelivered === null ? undefined : rawGraduacionDelivered === "true",
    graduacionDeliveredAt: rawGraduacionDeliveredAt === null ? undefined : rawGraduacionDeliveredAt || null,
    dni: rawDni === null ? undefined : rawDni || null,
    birthDate: rawBirthDate === null ? undefined : rawBirthDate || null,
    orientadorId: rawOrientadorId === null ? undefined : rawOrientadorId || null,
    active: rawActive === null ? undefined : rawActive === "true",
  });

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }

  const { orientadorId: rawParsedOrientadorId, formaciones, ...studentData } = parsed.data;
  // Qué formaciones va a terminar teniendo el alumno después de este patch (las nuevas si se
  // tocó el campo, si no las que ya tenía) — para decidir si las reglas de "solo Gym" aplican.
  const formacionesFinales = formaciones ?? existing.formaciones.map((f) => f.formacion);
  let orientadorId = rawParsedOrientadorId;
  if (esSoloGym(formacionesFinales)) {
    // Si se mandó un orientador explícito mientras el alumno es (o pasa a ser) solo-Gym, se
    // ignora. Si en cambio recién ahora pasa a ser solo-Gym (sin que este patch tocara el
    // orientador), se fuerza a desasignar el que ya tuviera cargado — pedido explícito: a los
    // alumnos de Gym no se les asigna orientador.
    if (orientadorId !== undefined || (formaciones !== undefined && esSoloGym(formaciones))) {
      orientadorId = null;
    }
  }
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
      await deleteStudentPhoto(existing.photoUrl);
    } catch (error) {
      if (error instanceof UploadError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }
  }

  // Si la graduación actual cambia a un valor distinto y no vacío, la anterior (con la fecha
  // que tenía y su estado real de entrega) se guarda sola en el historial.
  const shouldSnapshotGraduacion =
    studentData.graduacion !== undefined &&
    !!studentData.graduacion &&
    !!existing.graduacion &&
    studentData.graduacion !== existing.graduacion;

  const student = await prisma.$transaction(async (tx) => {
    if (orientadorId !== undefined) {
      await tx.orientadorStudent.deleteMany({ where: { studentId: id } });
      if (orientadorId) {
        await tx.orientadorStudent.create({ data: { studentId: id, orientadorId } });
      }
    }

    if (formaciones !== undefined) {
      await tx.studentFormacion.deleteMany({ where: { studentId: id } });
      if (formaciones.length > 0) {
        await tx.studentFormacion.createMany({ data: formaciones.map((formacion) => ({ studentId: id, formacion })) });
      }
    }

    if (shouldSnapshotGraduacion) {
      await tx.studentGraduationHistory.create({
        data: {
          studentId: id,
          graduacion: existing.graduacion!,
          authorizedAt: existing.evaluationDate,
          delivered: existing.graduacionDelivered,
          deliveredAt: existing.graduacionDeliveredAt,
        },
      });
    }

    return tx.student.update({
      where: { id, adminId: session.adminId },
      data: {
        ...studentData,
        ...(photoUrl ? { photoUrl } : {}),
      },
      include: studentInclude,
    });
  });

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "UPDATE_STUDENT",
    entity: "Student",
    entityId: student.id,
    detail: `${student.firstName} ${student.lastName}`,
  });

  // Si las formaciones cambiaron (o se cargaron por primera vez) y alguna coincide con un tipo
  // de arancel ya existente, anotarlo solo — ver src/lib/aranceles-server.ts. No desanota de
  // ninguna formación anterior a propósito, por si quedó anotado ahí por otro motivo.
  if (formaciones !== undefined) {
    await autoEnrollByFormaciones(student.id, session.adminId, formaciones);
  }

  return NextResponse.json({ student: toStudentResponse(student) });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const { id } = await params;
  const existing = await prisma.student.findUnique({ where: { id, adminId: session.adminId } });
  if (!existing) {
    return NextResponse.json({ error: "Alumno no encontrado" }, { status: 404 });
  }

  const attendanceCount = await prisma.attendance.count({ where: { studentId: id } });
  if (attendanceCount > 0) {
    return NextResponse.json(
      {
        error:
          "Este alumno tiene historial de asistencias. Para conservarlo, dalo de baja en vez de eliminarlo (podés reactivarlo cuando quieras).",
      },
      { status: 409 }
    );
  }

  const pendingMigration = await prisma.studentMigration.findFirst({
    where: { studentId: id, status: "PENDING" },
  });
  if (pendingMigration) {
    return NextResponse.json(
      { error: "Este alumno tiene una migración pendiente. Cancelala antes de eliminarlo." },
      { status: 409 }
    );
  }

  await prisma.student.delete({ where: { id, adminId: session.adminId } });
  await deleteStudentPhoto(existing.photoUrl);

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "DELETE_STUDENT",
    entity: "Student",
    entityId: id,
    detail: `${existing.firstName} ${existing.lastName}`,
  });

  return NextResponse.json({ ok: true });
}
