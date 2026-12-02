import { prisma } from "@/lib/prisma";
import {
  currentMonth,
  entregaToLedgerRow,
  estadoCuota,
  formatMoney,
  mesDeCobro,
  monthsBetween,
  montoRestante,
  movimientoToLedgerRow,
  ordenarDeudas,
  ordenarEntregas,
  rangoMesArgentina,
  type EstadoCuota,
  type LedgerRow,
} from "@/lib/aranceles-calc";
import { toArgentinaISODate } from "@/lib/time";

export type MovimientoRow = {
  id: string;
  tipo: "INGRESO" | "EGRESO";
  categoria: string;
  concepto: string;
  // Para un pago de cuota: el total cobrado hasta ahora (suma de sus entregas).
  amount: number;
  // Para un pago de cuota: fecha de la última entrega.
  date: string;
  estado: "PAGADO" | "NO_PAGADO";
  source: "movimiento" | "pago";
  studentId?: string;
  alumnoArancelId?: string | null;
  month?: string;
  numero: string;
  // Para un movimiento: true una vez que se exportó su recibo. Para un pago de cuota: true si
  // su ÚLTIMA entrega ya salió en un recibo exportado (desmarcar borra solo la última entrega,
  // ver borrarUltimaEntrega). Bloqueado = no se puede borrar directo, solo pidiéndoselo al
  // superadmin.
  locked: boolean;
  // Ya hay una solicitud de borrado sin resolver para este movimiento/pago puntual.
  requestPending: boolean;
  // Solo tiene valor en filas de categoría FEDERACION — ver montoIngresoPropio en
  // src/lib/aranceles-calc.ts.
  escuelaPorcentaje?: number | null;
  // Solo tiene valor en pagos de CUOTAS que arrancaron como "pago parcial": % de la primera
  // entrega — ver PagoArancel en el schema de Prisma.
  porcentajePagado?: number | null;
  // false = cuota Parcial. true en cualquier otro caso (incluidos los MovimientoFinanciero
  // sueltos, que no tienen este concepto).
  pagoCompletado: boolean;
  // Solo en pagos de cuota (ver estadoCuota en aranceles-calc.ts).
  estadoCuota?: EstadoCuota;
  montoCuota?: number | null;
  montoRestante?: number | null;
  cantidadEntregas?: number;
  // Monto de la última entrega (lo que se borra al "desmarcar").
  ultimaEntregaMonto?: number;
  // Cuánto de `amount` se cobró dentro del mes filtrado (cuando se filtra por mes): la caja
  // cuenta cada entrega en su mes de cobro. Igual a `amount` sin filtro de mes o en movimientos.
  cobradoEnPeriodo: number;
};

/** Mezcla los MovimientoFinanciero sueltos con los pagos de cuota por alumno (PagoArancel),
 * vistos como filas de solo-lectura con el mismo formato ("Cuota (Tipo), Apellido Nombre") —
 * usado tanto por el listado de la pestaña Gastos e ingresos como por la exportación a Excel,
 * para no mantener la misma lógica de combinación en dos lugares. Con filtro de mes, un pago
 * aparece en cada mes en que tuvo al menos una entrega cobrada. */
export async function getMovimientosList(
  adminId: string,
  filters: { month?: string | null; tipo?: string | null } = {}
): Promise<MovimientoRow[]> {
  const { month, tipo } = filters;
  const rango = month ? rangoMesArgentina(month) : null;

  const movimientos = await prisma.movimientoFinanciero.findMany({
    where: {
      adminId,
      ...(month ? { date: { startsWith: month } } : {}),
      ...(tipo ? { tipo } : {}),
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });

  const pagos =
    tipo === "EGRESO"
      ? []
      : await prisma.pagoArancel.findMany({
          where: { adminId, ...(rango ? { entregas: { some: { paidAt: rango } } } : {}) },
          include: {
            student: { select: { firstName: true, lastName: true } },
            tipoArancel: { select: { name: true, categoria: true } },
            entregas: true,
          },
          orderBy: { paidAt: "desc" },
        });

  // Ids (con el mismo prefijo "pago:" que usa el resto de esta función) con una solicitud de
  // borrado todavía sin resolver, para que el panel sepa mostrar "ya se pidió" en vez de dejar
  // mandar una segunda solicitud para lo mismo.
  const pendingRequests = await prisma.adminRequest.findMany({
    where: { adminId, type: "ELIMINAR_MOVIMIENTO", status: "PENDIENTE" },
    select: { targetId: true },
  });
  const pendingTargetIds = new Set(pendingRequests.map((r) => r.targetId));

  const enrollments = pagos.length
    ? await prisma.alumnoArancel.findMany({
        where: {
          studentId: { in: pagos.map((p) => p.studentId) },
          tipoArancelId: { in: pagos.map((p) => p.tipoArancelId) },
        },
        select: { id: true, studentId: true, tipoArancelId: true },
      })
    : [];
  const enrollmentMap = new Map(enrollments.map((e) => [`${e.studentId}:${e.tipoArancelId}`, e.id]));

  const pagoRows: MovimientoRow[] = pagos.map((p) => {
    const entregas = ordenarEntregas(p.entregas);
    const ultima = entregas[entregas.length - 1];
    const cobradoEnPeriodo = month
      ? entregas.filter((e) => mesDeCobro(e.paidAt) === month).reduce((sum, e) => sum + e.amount, 0)
      : p.amount;
    return {
      id: `pago:${p.id}`,
      tipo: "INGRESO",
      categoria: p.tipoArancel.categoria,
      concepto: `Cuota (${p.tipoArancel.name}), ${p.student.lastName} ${p.student.firstName}`,
      amount: p.amount,
      date: toArgentinaISODate(p.paidAt),
      estado: "PAGADO",
      source: "pago",
      studentId: p.studentId,
      alumnoArancelId: enrollmentMap.get(`${p.studentId}:${p.tipoArancelId}`) ?? null,
      month: p.month,
      // Mismo cálculo que /api/aranceles/movimientos/recibo, para que el número que aparece
      // impreso en el recibo sea el mismo que se puede buscar/exportar.
      numero: p.id.slice(-8).toUpperCase(),
      locked: Boolean(ultima ? ultima.reciboExportedAt : p.reciboExportedAt),
      requestPending: pendingTargetIds.has(`pago:${p.id}`),
      escuelaPorcentaje: p.escuelaPorcentaje,
      porcentajePagado: p.porcentajePagado,
      pagoCompletado: p.pagoCompletado,
      estadoCuota: estadoCuota(p),
      montoCuota: p.montoCuota,
      montoRestante: montoRestante(p),
      cantidadEntregas: entregas.length,
      ultimaEntregaMonto: ultima?.amount ?? p.amount,
      cobradoEnPeriodo,
    };
  });

  const movimientoRows: MovimientoRow[] = movimientos.map((m) => ({
    ...m,
    tipo: m.tipo as "INGRESO" | "EGRESO",
    estado: m.estado as "PAGADO" | "NO_PAGADO",
    source: "movimiento",
    numero: m.id.slice(-8).toUpperCase(),
    locked: Boolean(m.reciboExportedAt),
    requestPending: pendingTargetIds.has(m.id),
    pagoCompletado: true,
    cobradoEnPeriodo: m.amount,
  }));

  return [...movimientoRows, ...pagoRows].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/** Filas de caja (ver LedgerRow) de los meses pedidos — o de todo el historial con
 * months = null —, contando cada entrega de cuota en el mes en que se cobró. Es la fuente de
 * los totales del Resumen y del inicio del panel, para que todos sumen igual. */
export async function getLedgerRows(
  adminId: string,
  months: string[] | null,
  opts: { tipo?: "INGRESO" | "EGRESO" } = {}
): Promise<LedgerRow[]> {
  const [movimientos, entregas] = await Promise.all([
    prisma.movimientoFinanciero.findMany({
      where: {
        adminId,
        ...(months ? { OR: months.map((m) => ({ date: { startsWith: m } })) } : {}),
        ...(opts.tipo ? { tipo: opts.tipo } : {}),
      },
    }),
    opts.tipo === "EGRESO"
      ? Promise.resolve([])
      : prisma.entregaPago.findMany({
          where: {
            pago: { adminId },
            ...(months ? { OR: months.map((m) => ({ paidAt: rangoMesArgentina(m) })) } : {}),
          },
          include: {
            pago: { select: { escuelaPorcentaje: true, tipoArancel: { select: { name: true, categoria: true } } } },
          },
        }),
  ]);
  return [...movimientos.map(movimientoToLedgerRow), ...entregas.map((e) => entregaToLedgerRow(e, e.pago))];
}

/** Meses ("YYYY-MM") que tienen al menos un movimiento o una entrega cobrada, para poblar el
 * desplegable de la pestaña Gastos e ingresos en vez de un selector de mes libre (ver
 * MovimientosTab) — siempre incluye el mes actual aunque todavía no tenga nada, para poder
 * elegirlo antes de cargar el primer movimiento. Orden descendente (más reciente primero). */
export async function getMesesConDatos(adminId: string): Promise<string[]> {
  const [movimientos, entregas] = await Promise.all([
    prisma.movimientoFinanciero.findMany({ where: { adminId }, select: { date: true } }),
    prisma.entregaPago.findMany({ where: { pago: { adminId } }, select: { paidAt: true } }),
  ]);
  const meses = new Set<string>([currentMonth()]);
  for (const m of movimientos) meses.add(m.date.slice(0, 7));
  for (const e of entregas) meses.add(mesDeCobro(e.paidAt));
  return Array.from(meses).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}

export type PendienteDetalle = {
  tipoArancelId: string;
  nombre: string;
  estado: Exclude<EstadoCuota, "PAGADA">;
  montoRestante: number | null;
};

/** Alumnos (de una escuela) con al menos un arancel activo sin terminar de pagar en el mes
 * dado, y cuáles: cuotas Adeudadas (sin ningún PagoArancel — nunca se precrean filas
 * "pendientes", la ausencia de fila ya lo es) y cuotas Parciales (ver estadoCuota). */
export async function getPendingAranceles(adminId: string, month: string) {
  const enrollments = await prisma.alumnoArancel.findMany({
    where: {
      active: true,
      startMonth: { lte: month },
      student: { adminId, active: true },
      tipoArancel: { active: true },
    },
    include: { student: { select: { id: true, firstName: true, lastName: true } }, tipoArancel: true },
  });
  if (enrollments.length === 0) return [];

  const pagos = await prisma.pagoArancel.findMany({
    where: { adminId, month, tipoArancelId: { in: enrollments.map((e) => e.tipoArancelId) } },
    select: { studentId: true, tipoArancelId: true, amount: true, montoCuota: true, pagoCompletado: true },
  });
  const pagoByKey = new Map(pagos.map((p) => [`${p.studentId}:${p.tipoArancelId}`, p]));

  const byStudent = new Map<
    string,
    { studentId: string; studentName: string; tiposPendientes: string[]; pendientes: PendienteDetalle[] }
  >();
  for (const e of enrollments) {
    const pago = pagoByKey.get(`${e.studentId}:${e.tipoArancelId}`);
    const estado = estadoCuota(pago);
    if (estado === "PAGADA") continue;
    const restante = montoRestante(pago);
    const entry = byStudent.get(e.studentId) ?? {
      studentId: e.studentId,
      studentName: `${e.student.lastName}, ${e.student.firstName}`,
      tiposPendientes: [],
      pendientes: [],
    };
    entry.tiposPendientes.push(
      estado === "PARCIAL"
        ? `${e.tipoArancel.name} (parcial${restante != null ? `, falta ${formatMoney(restante)}` : ""})`
        : e.tipoArancel.name
    );
    entry.pendientes.push({ tipoArancelId: e.tipoArancelId, nombre: e.tipoArancel.name, estado, montoRestante: restante });
    byStudent.set(e.studentId, entry);
  }
  return Array.from(byStudent.values());
}

/** Cantidad de alumnos (no de pagos sueltos) con algo pendiente este mes — Adeudado o Parcial —,
 * lo que se muestra en el badge del sidebar. */
export async function countStudentsWithUnpaidAranceles(adminId: string, month: string): Promise<number> {
  const pending = await getPendingAranceles(adminId, month);
  return pending.length;
}

export type DeudaRow = {
  studentId: string;
  studentName: string;
  tipoArancelId: string;
  tipoArancelName: string;
  categoria: string;
  // Meses que no están Pagados: Adeudados + Parciales.
  mesesAdeudados: number;
  // De esos, cuántos son Parciales y cuánto falta de ellos en pesos. Los Adeudados no tienen
  // monto: sin precio fijo no hay de dónde sacarlo (ver montoRestante).
  mesesParciales: number;
  montoRestanteParciales: number;
  desde: string; // primer mes "YYYY-MM" sin terminar de pagar, para mostrar "atrasado desde X"
  meses: string[]; // todos los meses "YYYY-MM" sin terminar de pagar, en orden
};

/** Para cada alumno anotado a un arancel (CUOTAS, FEDERACION o cualquier otra categoría —
 * mismo mecanismo de AlumnoArancel para todas), cuenta cuántos meses le corresponden desde
 * `startMonth` hasta el mes actual (inclusive) que NO están Pagados (ver estadoCuota) — mismo
 * criterio que getPendingAranceles, pero mirando todo el historial en vez de un solo mes. Solo
 * devuelve filas con al menos un mes adeudado; el llamador decide a partir de cuántos meses
 * mostrar una alerta (ver ResumenTab). */
export async function getStudentsDebt(adminId: string): Promise<DeudaRow[]> {
  const mesActual = currentMonth();

  const enrollments = await prisma.alumnoArancel.findMany({
    where: {
      active: true,
      startMonth: { lte: mesActual },
      student: { adminId, active: true },
      tipoArancel: { active: true },
    },
    include: { student: { select: { firstName: true, lastName: true } }, tipoArancel: true },
  });
  if (enrollments.length === 0) return [];

  const pagos = await prisma.pagoArancel.findMany({
    where: {
      adminId,
      studentId: { in: enrollments.map((e) => e.studentId) },
      tipoArancelId: { in: enrollments.map((e) => e.tipoArancelId) },
      month: { lte: mesActual },
    },
    select: { studentId: true, tipoArancelId: true, month: true, amount: true, montoCuota: true, pagoCompletado: true },
  });
  type PagoMes = (typeof pagos)[number];
  const pagosByEnrollment = new Map<string, Map<string, PagoMes>>();
  for (const p of pagos) {
    const key = `${p.studentId}:${p.tipoArancelId}`;
    const byMonth = pagosByEnrollment.get(key) ?? new Map<string, PagoMes>();
    byMonth.set(p.month, p);
    pagosByEnrollment.set(key, byMonth);
  }

  const result: DeudaRow[] = [];
  for (const e of enrollments) {
    const byMonth = pagosByEnrollment.get(`${e.studentId}:${e.tipoArancelId}`) ?? new Map<string, PagoMes>();
    const adeudados = monthsBetween(e.startMonth, mesActual).filter((m) => estadoCuota(byMonth.get(m)) !== "PAGADA");
    if (adeudados.length === 0) continue;
    const parciales = adeudados.filter((m) => estadoCuota(byMonth.get(m)) === "PARCIAL");
    result.push({
      studentId: e.studentId,
      studentName: `${e.student.lastName}, ${e.student.firstName}`,
      tipoArancelId: e.tipoArancelId,
      tipoArancelName: e.tipoArancel.name,
      categoria: e.tipoArancel.categoria,
      mesesAdeudados: adeudados.length,
      mesesParciales: parciales.length,
      montoRestanteParciales: parciales.reduce((sum, m) => sum + (montoRestante(byMonth.get(m)) ?? 0), 0),
      desde: adeudados[0]!,
      meses: adeudados,
    });
  }
  return ordenarDeudas(result);
}

export type ResultadoBorrarEntrega =
  | { resultado: "SIN_PAGO" }
  | { resultado: "BLOQUEADA" }
  | { resultado: "PAGO_BORRADO" | "ENTREGA_BORRADA"; montoBorrado: number };

/** "Desmarcar" un pago de cuota: borra SOLO su última entrega. Si era la única, se borra el pago
 * entero (la cuota vuelve a Adeudada); si quedan otras, el pago vuelve a Parcial con lo cobrado
 * hasta la entrega anterior. Si esa última entrega ya salió en un recibo exportado, no se borra
 * (BLOQUEADA) salvo con `ignorarBloqueo` — que usa solo la aprobación del superadmin. */
export async function borrarUltimaEntrega(
  pagoId: string,
  opts: { ignorarBloqueo?: boolean } = {}
): Promise<ResultadoBorrarEntrega> {
  return prisma.$transaction(async (tx): Promise<ResultadoBorrarEntrega> => {
    const pago = await tx.pagoArancel.findUnique({ where: { id: pagoId }, include: { entregas: true } });
    if (!pago) return { resultado: "SIN_PAGO" };
    const entregas = ordenarEntregas(pago.entregas);
    const ultima = entregas[entregas.length - 1];
    const bloqueada = ultima ? Boolean(ultima.reciboExportedAt) : Boolean(pago.reciboExportedAt);
    if (bloqueada && !opts.ignorarBloqueo) return { resultado: "BLOQUEADA" };

    if (!ultima || entregas.length === 1) {
      await tx.pagoArancel.delete({ where: { id: pago.id } });
      return { resultado: "PAGO_BORRADO", montoBorrado: pago.amount };
    }

    const restantes = entregas.slice(0, -1);
    await tx.entregaPago.delete({ where: { id: ultima.id } });
    await tx.pagoArancel.update({
      where: { id: pago.id },
      data: {
        amount: restantes.reduce((sum, e) => sum + e.amount, 0),
        paidAt: restantes[restantes.length - 1]!.paidAt,
        // Solo una cuota parcial puede tener más de una entrega: sin su última entrega, vuelve a
        // quedar pendiente de completar.
        pagoCompletado: false,
      },
    });
    return { resultado: "ENTREGA_BORRADA", montoBorrado: ultima.amount };
  });
}

async function enrollIfNeeded(studentId: string, tipoArancelId: string): Promise<void> {
  const existing = await prisma.alumnoArancel.findUnique({
    where: { studentId_tipoArancelId: { studentId, tipoArancelId } },
  });
  if (existing?.active) return;
  if (existing) {
    await prisma.alumnoArancel.update({ where: { id: existing.id }, data: { active: true, startMonth: currentMonth() } });
  } else {
    await prisma.alumnoArancel.create({ data: { studentId, tipoArancelId, startMonth: currentMonth() } });
  }
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Automatización: si alguna de las "formaciones" del alumno (Arte Marcial, Taichi, Yoga,
 * Armas de Corte, etc. — puede tener varias a la vez) coincide con el NOMBRE de un tipo de
 * arancel activo de la escuela, lo anota solo a ese arancel, sin que el admin tenga que
 * hacerlo a mano. La comparación ignora mayúsculas/minúsculas y espacios de más, para que no
 * dependa de cómo se haya tipeado cada uno. No desanota de nada si las formaciones cambian —
 * es intencional, para no sacar algo que el admin haya anotado manualmente por otro motivo
 * (ver plan de Aranceles). */
export async function autoEnrollByFormaciones(studentId: string, adminId: string, formaciones: string[]): Promise<void> {
  if (formaciones.length === 0) return;
  const tipos = await prisma.tipoArancel.findMany({ where: { adminId, active: true } });
  for (const formacion of formaciones) {
    const tipo = tipos.find((t) => sameName(t.name, formacion));
    if (tipo) await enrollIfNeeded(studentId, tipo.id);
  }
}

/** La otra dirección de la misma automatización: cuando se crea (o se reactiva/renombra) un
 * tipo de arancel cuyo nombre coincide con alguna "formación" de alumnos ya existentes, los
 * anota a todos de una, sin esperar a que alguien edite cada ficha. */
export async function autoEnrollStudentsForTipo(adminId: string, tipoArancelId: string, tipoName: string): Promise<void> {
  const students = await prisma.student.findMany({
    where: { adminId, active: true, formaciones: { some: {} } },
    select: { id: true, formaciones: { select: { formacion: true } } },
  });
  for (const s of students) {
    if (s.formaciones.some((f) => sameName(f.formacion, tipoName))) {
      await enrollIfNeeded(s.id, tipoArancelId);
    }
  }
}
