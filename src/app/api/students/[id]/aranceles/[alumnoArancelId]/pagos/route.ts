import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { calcularMontoCuota, estadoCuota, formatMoney, ordenarEntregas } from "@/lib/aranceles-calc";
import { borrarUltimaEntrega } from "@/lib/aranceles-server";
import {
  pagoArancelCreateSchema,
  pagoArancelEntregaSchema,
  pagoArancelMonthSchema,
  pagoArancelUpdatePorcentajeSchema,
} from "@/lib/validations";

type Params = { params: Promise<{ id: string; alumnoArancelId: string }> };

async function loadEnrollment(id: string, alumnoArancelId: string, adminId: string) {
  const enrollment = await prisma.alumnoArancel.findUnique({
    where: { id: alumnoArancelId },
    include: { student: true, tipoArancel: true },
  });
  if (!enrollment || enrollment.studentId !== id || enrollment.student.adminId !== adminId) return null;
  return enrollment;
}

function findPago(studentId: string, tipoArancelId: string, month: string) {
  return prisma.pagoArancel.findUnique({
    where: { studentId_tipoArancelId_month: { studentId, tipoArancelId, month } },
  });
}

// La fecha llega como "YYYY-MM-DD" (fecha real del cobro); se guarda a las 12:00 UTC (09:00 en
// Argentina) para que nunca caiga en el día anterior o siguiente al pasarla a hora local.
function fechaDeCobro(date: string): Date {
  return new Date(`${date}T12:00:00.000Z`);
}

// Registra el pago de una cuota con su primera entrega. Si es parcial, esa entrega fija el
// valor de la cuota por regla de 3 (ver calcularMontoCuota); las entregas siguientes van por
// el PATCH de abajo.
export async function POST(request: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const { id, alumnoArancelId } = await params;
  const enrollment = await loadEnrollment(id, alumnoArancelId, session.adminId);
  if (!enrollment) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = pagoArancelCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  const { month, date, amount, porcentajePagado } = parsed.data;
  const categoria = enrollment.tipoArancel.categoria;

  if (porcentajePagado != null && categoria !== "CUOTAS") {
    return NextResponse.json({ error: "Solo las cuotas se pueden pagar en partes" }, { status: 400 });
  }
  if (parsed.data.escuelaPorcentaje != null && categoria !== "FEDERACION") {
    return NextResponse.json(
      { error: "El % para la escuela solo corresponde a pagos de Federación" },
      { status: 400 }
    );
  }
  // Federación sin % explícito: el configurado en la actividad. Se guarda en el pago, así queda
  // fijo aunque la actividad cambie después.
  const escuelaPorcentaje =
    categoria === "FEDERACION"
      ? (parsed.data.escuelaPorcentaje ?? enrollment.tipoArancel.federacionPorcentaje ?? null)
      : null;

  const existing = await findPago(id, enrollment.tipoArancelId, month);
  if (existing) {
    return NextResponse.json(
      {
        error:
          estadoCuota(existing) === "PARCIAL"
            ? "Esta cuota ya tiene un pago parcial: cargá el resto con \"Agregar entrega\""
            : "Esta cuota ya está pagada",
      },
      { status: 409 }
    );
  }

  const paidAt = fechaDeCobro(date);
  const pago = await prisma.pagoArancel.create({
    data: {
      studentId: id,
      tipoArancelId: enrollment.tipoArancelId,
      adminId: session.adminId,
      month,
      paidAt,
      amount,
      escuelaPorcentaje,
      porcentajePagado: porcentajePagado ?? null,
      montoCuota: porcentajePagado != null ? calcularMontoCuota(amount, porcentajePagado) : null,
      // Un pago parcial arranca Parcial: recién pasa a Pagada cuando el admin marca que una
      // entrega completa la cuota (ver PATCH más abajo).
      pagoCompletado: porcentajePagado == null,
      entregas: { create: { amount, paidAt } },
    },
  });

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "MARK_ARANCEL_PAID",
    entity: "PagoArancel",
    entityId: pago.id,
    detail: `${enrollment.student.lastName}, ${enrollment.student.firstName} -> ${enrollment.tipoArancel.name} (${month})${
      porcentajePagado != null ? ` parcial ${porcentajePagado}%` : ""
    }`,
  });

  return NextResponse.json({ pago }, { status: 201 });
}

// Dos usos distintos bajo el mismo PATCH, según qué campo llegue en el body:
// - monto: agregar una entrega a una cuota Parcial (ver pagoArancelEntregaSchema).
// - escuelaPorcentaje: cargar (o corregir) a posteriori el % de un pago de FEDERACION.
export async function PATCH(request: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const { id, alumnoArancelId } = await params;
  const enrollment = await loadEnrollment(id, alumnoArancelId, session.adminId);
  if (!enrollment) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const alumno = `${enrollment.student.lastName}, ${enrollment.student.firstName}`;

  if (body && typeof body === "object" && "monto" in body) {
    const parsed = pagoArancelEntregaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
    }
    const { month, date, monto, completa } = parsed.data;

    const existingPago = await prisma.pagoArancel.findUnique({
      where: { studentId_tipoArancelId_month: { studentId: id, tipoArancelId: enrollment.tipoArancelId, month } },
      include: { entregas: true },
    });
    if (!existingPago) {
      return NextResponse.json({ error: "No hay un pago para ese mes" }, { status: 404 });
    }
    if (estadoCuota(existingPago) !== "PARCIAL") {
      return NextResponse.json({ error: "Esta cuota no tiene un pago parcial pendiente de completar" }, { status: 409 });
    }

    const paidAt = fechaDeCobro(date);
    // La fecha del pago es la de su última entrega en orden de cobro (normalmente la que se
    // está cargando ahora, salvo que se cargue una entrega con fecha anterior).
    const ultimaFecha = ordenarEntregas([...existingPago.entregas, { paidAt, amount: monto }]).at(-1)!.paidAt;

    const pago = await prisma.pagoArancel.update({
      where: { id: existingPago.id },
      data: {
        amount: existingPago.amount + monto,
        paidAt: ultimaFecha,
        pagoCompletado: completa,
        entregas: { create: { amount: monto, paidAt } },
      },
    });

    await logChange({
      actor: session.displayName,
      adminId: session.adminId,
      action: completa ? "COMPLETE_ARANCEL_PAGO_PARCIAL" : "ADD_ARANCEL_ENTREGA",
      entity: "PagoArancel",
      entityId: pago.id,
      detail: `${alumno} -> ${enrollment.tipoArancel.name} (${month}): +${formatMoney(monto)}${completa ? " (completa la cuota)" : ""}`,
    });

    return NextResponse.json({ pago });
  }

  const parsed = pagoArancelUpdatePorcentajeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  if (enrollment.tipoArancel.categoria !== "FEDERACION") {
    return NextResponse.json(
      { error: "El % para la escuela solo corresponde a pagos de Federación" },
      { status: 400 }
    );
  }

  const existingPago = await findPago(id, enrollment.tipoArancelId, parsed.data.month);
  if (!existingPago) {
    return NextResponse.json({ error: "No hay un pago para ese mes" }, { status: 404 });
  }

  const pago = await prisma.pagoArancel.update({
    where: { id: existingPago.id },
    data: { escuelaPorcentaje: parsed.data.escuelaPorcentaje },
  });

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "UPDATE_ARANCEL_ESCUELA_PORCENTAJE",
    entity: "PagoArancel",
    entityId: pago.id,
    detail: `${alumno} -> ${enrollment.tipoArancel.name} (${parsed.data.month}): ${parsed.data.escuelaPorcentaje}%`,
  });

  return NextResponse.json({ pago });
}

// "Desmarcar": borra solo la última entrega de la cuota (ver borrarUltimaEntrega). Si era la
// única, la cuota vuelve a Adeudada; si quedan otras, vuelve a Parcial.
export async function DELETE(request: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const { id, alumnoArancelId } = await params;
  const enrollment = await loadEnrollment(id, alumnoArancelId, session.adminId);
  if (!enrollment) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const month = request.nextUrl.searchParams.get("month");
  const parsed = pagoArancelMonthSchema.safeParse({ month });
  if (!parsed.success) {
    return NextResponse.json({ error: "Mes inválido" }, { status: 400 });
  }

  const existingPago = await findPago(id, enrollment.tipoArancelId, parsed.data.month);
  if (!existingPago) {
    return NextResponse.json({ ok: true });
  }

  const result = await borrarUltimaEntrega(existingPago.id);

  // La última entrega ya salió en un recibo exportado: no se puede desmarcar directo, hay que
  // pedírselo al superadmin (ver AdminRequest y POST /api/aranceles/movimientos/solicitudes).
  if (result.resultado === "BLOQUEADA") {
    return NextResponse.json(
      {
        error:
          "La última entrega de esta cuota ya salió en un recibo exportado y no se puede desmarcar directamente. Pedí su borrado al superadmin.",
      },
      { status: 409 }
    );
  }

  if (result.resultado !== "SIN_PAGO") {
    await logChange({
      actor: session.displayName,
      adminId: session.adminId,
      action: result.resultado === "PAGO_BORRADO" ? "UNMARK_ARANCEL_PAID" : "DELETE_ARANCEL_ENTREGA",
      entity: "PagoArancel",
      entityId: existingPago.id,
      detail: `${enrollment.student.lastName}, ${enrollment.student.firstName} -> ${enrollment.tipoArancel.name} (${parsed.data.month}): -${formatMoney(result.montoBorrado)}`,
    });
  }

  return NextResponse.json({ ok: true, resultado: result.resultado });
}
