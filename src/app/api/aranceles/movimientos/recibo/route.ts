import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { buildReciboPdf } from "@/lib/export/recibo-pdf";
import { detalleEntregas, estadoCuota, formatMonth, montoRestante, type DetalleEntrega } from "@/lib/aranceles-calc";
import { toArgentinaISODate } from "@/lib/time";

// Recibo de un ingreso puntual: sirve tanto para una cuota pagada por un alumno (PagoArancel,
// id con el prefijo "pago:" que ya usa el listado de /api/aranceles/movimientos) como para un
// ingreso suelto cargado a mano (MovimientoFinanciero). Solo ingresos — no tiene sentido un
// "recibo" de un gasto.
export async function GET(request: NextRequest) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta id" }, { status: 400 });
  }

  const admin = await prisma.admin.findUnique({
    where: { id: session.adminId },
    select: { displayName: true, contactEmail: true, contactPhone: true },
  });
  const schoolName = admin?.displayName?.trim() || session.displayName;

  let recibo: {
    concepto: string;
    categoria?: string;
    amount: number;
    date: string;
    alumno?: string;
    mesCuota?: string;
    entregas?: DetalleEntrega[];
    saldoPendiente?: number | null;
    numero: string;
  };

  if (id.startsWith("pago:")) {
    const pagoId = id.slice("pago:".length);
    const pago = await prisma.pagoArancel.findUnique({
      where: { id: pagoId },
      include: { student: true, tipoArancel: true, entregas: true },
    });
    if (!pago || pago.adminId !== session.adminId) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    // Detalle "Pago 1 / Pago 2…" solo cuando la cuota se pagó (o se está pagando) en partes; un
    // pago completo de una sola vez sale igual que siempre.
    const enPartes = pago.montoCuota != null || pago.entregas.length > 1;
    recibo = {
      concepto: `Cuota — ${pago.tipoArancel.name}`,
      categoria: pago.tipoArancel.categoria,
      amount: pago.amount,
      date: toArgentinaISODate(pago.paidAt),
      alumno: `${pago.student.lastName}, ${pago.student.firstName}`,
      mesCuota: formatMonth(pago.month),
      entregas: enPartes ? detalleEntregas(pago.montoCuota, pago.entregas) : undefined,
      saldoPendiente: enPartes ? (estadoCuota(pago) === "PARCIAL" ? montoRestante(pago) : 0) : undefined,
      numero: pagoId.slice(-8).toUpperCase(),
    };
    // A partir de acá, cada entrega que aparece en este recibo queda protegida contra borrado
    // directo (ver EntregaPago.reciboExportedAt) — solo se setea la primera vez. Las entregas
    // que se carguen después quedan libres hasta que salgan en un recibo nuevo.
    const ahora = new Date();
    await prisma.entregaPago.updateMany({
      where: { pagoArancelId: pagoId, reciboExportedAt: null },
      data: { reciboExportedAt: ahora },
    });
    if (!pago.reciboExportedAt) {
      await prisma.pagoArancel.update({ where: { id: pagoId }, data: { reciboExportedAt: ahora } });
    }
  } else {
    const movimiento = await prisma.movimientoFinanciero.findUnique({ where: { id, adminId: session.adminId } });
    if (!movimiento || movimiento.tipo !== "INGRESO") {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    recibo = {
      concepto: movimiento.concepto,
      categoria: movimiento.categoria,
      amount: movimiento.amount,
      date: movimiento.date,
      numero: movimiento.id.slice(-8).toUpperCase(),
    };
    if (!movimiento.reciboExportedAt) {
      await prisma.movimientoFinanciero.update({ where: { id }, data: { reciboExportedAt: new Date() } });
    }
  }

  const buffer = buildReciboPdf({
    schoolName,
    contactEmail: admin?.contactEmail,
    contactPhone: admin?.contactPhone,
    ...recibo,
  });

  await logChange({
    actor: session.displayName,
    adminId: session.adminId,
    action: "GENERATE_RECIBO",
    entity: id.startsWith("pago:") ? "PagoArancel" : "MovimientoFinanciero",
    detail: `${recibo.concepto}${recibo.alumno ? ` — ${recibo.alumno}` : ""} ($${recibo.amount})`,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="recibo_${recibo.date}_${recibo.numero}.pdf"`,
    },
  });
}
