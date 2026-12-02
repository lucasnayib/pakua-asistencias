// Funciones puras (sin Prisma): seguras para importar tanto desde componentes de cliente
// como desde rutas de servidor. Las consultas a la base (que sí necesitan Prisma) viven en
// src/lib/aranceles-server.ts.
import { toArgentinaISODate } from "@/lib/time";

// "YYYY-MM" del mes actual en Argentina. A diferencia de getLocalNow() (pensado para usarse
// del lado del cliente, donde "la hora local" es la del dispositivo de quien está mirando la
// pantalla, en Argentina), esta función se llama solo del lado del servidor — y el servidor
// puede estar corriendo en cualquier huso horario (UTC es lo más común). "Qué mes es hoy" para
// calcular cuotas pendientes tiene que ser el mes en Argentina, no el del servidor.
export function currentMonth(): string {
  return toArgentinaISODate(new Date()).slice(0, 7);
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Lista de "YYYY-MM" desde `start` hasta `end`, ambos inclusive — usada para contar cuántos
 * meses le corresponden a un alumno desde que se anotó a un arancel (ver getStudentsDebt en
 * aranceles-server.ts). Si el rango es inválido o está invertido, devuelve []. */
export function monthsBetween(start: string, end: string): string[] {
  const [startYear, startM] = start.split("-").map(Number);
  const [endYear, endM] = end.split("-").map(Number);
  if (!startYear || !startM || !endYear || !endM) return [];
  const months: string[] = [];
  let year = startYear;
  let m = startM;
  while (year < endYear || (year === endYear && m <= endM)) {
    months.push(`${year}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      year++;
    }
  }
  return months;
}

export function formatMonth(month: string): string {
  const [year, m] = month.split("-");
  if (!year || !m) return month;
  const names = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  return `${names[Number(m) - 1] ?? m} ${year}`;
}

/** Fila normalizada para los cálculos de abajo: un MovimientoFinanciero o una EntregaPago
 * (siempre "pagada": es plata que efectivamente entró) vistos como un mismo tipo de movimiento.
 * `month` es el mes en que la plata se movió — para una entrega, el mes en que se cobró
 * (mesDeCobro), no el mes de la cuota que paga. */
export type LedgerRow = {
  tipo: "INGRESO" | "EGRESO";
  categoria: string;
  concepto: string;
  amount: number;
  month: string; // "YYYY-MM"
  estado: "PAGADO" | "NO_PAGADO";
  // Solo tiene valor en filas de categoría FEDERACION: % de `amount` que es ingreso propio de
  // la escuela (ver montoIngresoPropio). null/undefined = todavía no se cargó, se trata como 0%.
  escuelaPorcentaje?: number | null;
};

export function movimientoToLedgerRow(m: {
  tipo: string;
  categoria: string;
  concepto: string;
  amount: number;
  date: string;
  estado: string;
  escuelaPorcentaje?: number | null;
}): LedgerRow {
  return {
    tipo: m.tipo as "INGRESO" | "EGRESO",
    categoria: m.categoria,
    concepto: m.concepto,
    amount: m.amount,
    month: m.date.slice(0, 7),
    estado: m.estado as "PAGADO" | "NO_PAGADO",
    escuelaPorcentaje: m.escuelaPorcentaje,
  };
}

/** Una entrega de una cuota vista como fila de caja: cuenta en el mes en que se cobró. */
export function entregaToLedgerRow(
  entrega: { amount: number; paidAt: Date | string },
  pago: { escuelaPorcentaje?: number | null; tipoArancel: { name: string; categoria: string } }
): LedgerRow {
  return {
    tipo: "INGRESO",
    categoria: pago.tipoArancel.categoria,
    concepto: pago.tipoArancel.name,
    amount: entrega.amount,
    month: mesDeCobro(entrega.paidAt),
    estado: "PAGADO",
    escuelaPorcentaje: pago.escuelaPorcentaje,
  };
}

// ---------------------------------------------------------------------------------------------
// Estado de una cuota (ver GLOSSARY.md). Es la ÚNICA regla que decide si una cuota está Pagada,
// Parcial o Adeudada: el número rojo del menú, los pendientes del mes, la lista de deudas, la
// pestaña Movimientos y el recibo la usan a ella en vez de mirar si "existe un PagoArancel".
// ---------------------------------------------------------------------------------------------

export type EstadoCuota = "PAGADA" | "PARCIAL" | "ADEUDADA";

/** null/undefined = no hay ningún PagoArancel para esa cuota. */
export function estadoCuota(pago: { pagoCompletado: boolean } | null | undefined): EstadoCuota {
  if (!pago) return "ADEUDADA";
  return pago.pagoCompletado ? "PAGADA" : "PARCIAL";
}

/** Valor total de la cuota por regla de 3 a partir de la primera entrega parcial: si $3.000 son
 * el 30%, la cuota vale $10.000. Redondeado al peso más cercano. */
export function calcularMontoCuota(montoPrimeraEntrega: number, porcentajePagado: number): number {
  return Math.round((montoPrimeraEntrega * 100) / porcentajePagado);
}

/** Cuánto le falta pagar al alumno, en pesos. 0 si la cuota está Pagada (aunque el admin la haya
 * dado por completa con menos plata: la diferencia se perdonó). null si no se puede saber: una
 * cuota Adeudada no tiene ninguna entrega de la que sacar el valor de la cuota. */
export function montoRestante(
  pago: { amount: number; montoCuota: number | null; pagoCompletado: boolean } | null | undefined
): number | null {
  const estado = estadoCuota(pago);
  if (estado === "ADEUDADA") return null;
  if (estado === "PAGADA") return 0;
  if (pago!.montoCuota == null) return null;
  return Math.max(0, pago!.montoCuota - pago!.amount);
}

/** % de la cuota cubierto por lo cobrado hasta ahora, redondeado. null si el pago nunca fue
 * parcial (no hay un valor de cuota contra el cual comparar). */
export function porcentajeAcumulado(montoCuota: number | null, acumulado: number): number | null {
  if (montoCuota == null || montoCuota <= 0) return null;
  return Math.round((acumulado * 100) / montoCuota);
}

export type DetalleEntrega = {
  numero: number; // 1, 2, 3… en orden de cobro
  amount: number;
  fecha: string; // "YYYY-MM-DD" en hora de Argentina
  porcentajeAcumulado: number | null; // % de la cuota pagado hasta esta entrega inclusive
};

/** Las entregas de un pago en orden de cobro, con el % acumulado de cada una — lo que muestra
 * el recibo ("Pago 1: $3.000 (30%) – 15/11/2026"). */
export function detalleEntregas(
  montoCuota: number | null,
  entregas: { amount: number; paidAt: Date | string; createdAt?: Date | string }[]
): DetalleEntrega[] {
  const ordenadas = ordenarEntregas(entregas);
  let acumulado = 0;
  return ordenadas.map((e, i) => {
    acumulado += e.amount;
    return {
      numero: i + 1,
      amount: e.amount,
      fecha: toArgentinaISODate(new Date(e.paidAt)),
      porcentajeAcumulado: porcentajeAcumulado(montoCuota, acumulado),
    };
  });
}

/** Orden de cobro: por fecha de pago y, a igual fecha, por cuándo se cargó. */
export function ordenarEntregas<T extends { paidAt: Date | string; createdAt?: Date | string }>(entregas: T[]): T[] {
  const t = (d: Date | string | undefined) => (d === undefined ? 0 : new Date(d).getTime());
  return entregas.slice().sort((a, b) => t(a.paidAt) - t(b.paidAt) || t(a.createdAt) - t(b.createdAt));
}

/** "YYYY-MM" en que se cobró una entrega, en hora de Argentina (no la del servidor). */
export function mesDeCobro(paidAt: Date | string): string {
  return toArgentinaISODate(new Date(paidAt)).slice(0, 7);
}

/** Mes siguiente a "YYYY-MM". */
export function nextMonth(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;
}

/** Mes anterior a "YYYY-MM". */
export function previousMonth(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return m === 1 ? `${year - 1}-12` : `${year}-${String(m - 1).padStart(2, "0")}`;
}

/** Rango [gte, lt) de instantes que caen dentro de un mes en hora de Argentina (UTC-3 todo el
 * año, sin horario de verano) — para filtrar entregas por mes de cobro en la base. */
export function rangoMesArgentina(month: string): { gte: Date; lt: Date } {
  return {
    gte: new Date(`${month}-01T00:00:00-03:00`),
    lt: new Date(`${nextMonth(month)}-01T00:00:00-03:00`),
  };
}

/** Solo lo PAGADO cuenta para cualquier total — una entrega siempre pasa (es plata cobrada);
 * un MovimientoFinanciero NO_PAGADO se registra pero no suma. */
export function soloPagadas(rows: LedgerRow[]): LedgerRow[] {
  return rows.filter((r) => r.estado === "PAGADO");
}

// Categorías de ingreso que la escuela cobra para reenviar a un tercero (hoy solo FEDERACION):
// no son 100% ingreso propio, sino un porcentaje variable que depende de la actividad y del
// momento (ver escuelaPorcentaje en LedgerRow) — el resto no suma en los totales/KPIs ni en el
// desglose por categoría, solo queda como registro de que se cobró y se pagó.
const CATEGORIAS_INGRESO_CON_PORCENTAJE = new Set(["FEDERACION"]);

/** Cuánto de esta fila es de verdad ingreso propio de la escuela. Para la mayoría de las
 * categorías es el monto completo; para FEDERACION es solo el porcentaje acordado (0 si
 * todavía no se cargó ese dato — mismo comportamiento que antes de que existiera el %, cuando
 * FEDERACION se excluía por completo). */
export function montoIngresoPropio(row: { tipo: string; categoria: string; amount: number; escuelaPorcentaje?: number | null }): number {
  if (row.tipo !== "INGRESO") return 0;
  if (!CATEGORIAS_INGRESO_CON_PORCENTAJE.has(row.categoria)) return row.amount;
  return Math.round((row.amount * (row.escuelaPorcentaje ?? 0)) / 100);
}

export function totalPorTipo(rows: LedgerRow[], tipo: "INGRESO" | "EGRESO"): number {
  const pagadas = soloPagadas(rows).filter((r) => r.tipo === tipo);
  if (tipo === "EGRESO") return pagadas.reduce((sum, r) => sum + r.amount, 0);
  return pagadas.reduce((sum, r) => sum + montoIngresoPropio(r), 0);
}

/** Total pagado de una categoría puntual, sin importar si cuenta como ingreso propio —
 * se usa para mostrar por separado lo recaudado para terceros (ej. FEDERACION), que no
 * debe sumar en "Ingresos" pero sí tiene que poder verse cuánto es. */
export function totalCategoria(rows: LedgerRow[], tipo: "INGRESO" | "EGRESO", categoria: string): number {
  return soloPagadas(rows)
    .filter((r) => r.tipo === tipo && r.categoria === categoria)
    .reduce((sum, r) => sum + r.amount, 0);
}

/** De lo recaudado para una categoría con porcentaje variable (ver montoIngresoPropio), cuánto
 * de eso es de verdad ingreso propio de la escuela — complementa totalCategoria (que da el
 * total recaudado, sin descontar nada) para poder mostrar el desglose completo. */
export function totalIngresoPropioCategoria(rows: LedgerRow[], categoria: string): number {
  return soloPagadas(rows)
    .filter((r) => r.tipo === "INGRESO" && r.categoria === categoria)
    .reduce((sum, r) => sum + montoIngresoPropio(r), 0);
}

export function calcularKpis(rows: LedgerRow[]) {
  const ingresosTotales = totalPorTipo(rows, "INGRESO");
  const egresosTotales = totalPorTipo(rows, "EGRESO");
  return { ingresosTotales, egresosTotales, saldo: ingresosTotales - egresosTotales };
}

export function desglosePorCategoria(rows: LedgerRow[], tipo: "INGRESO" | "EGRESO") {
  const porCategoria = new Map<string, number>();
  for (const row of soloPagadas(rows).filter((r) => r.tipo === tipo)) {
    const monto = tipo === "EGRESO" ? row.amount : montoIngresoPropio(row);
    if (monto === 0) continue;
    porCategoria.set(row.categoria, (porCategoria.get(row.categoria) ?? 0) + monto);
  }
  return Array.from(porCategoria.entries())
    .map(([categoria, total]) => ({ categoria, total }))
    .sort((a, b) => b.total - a.total);
}

/** Comparación simple entre dos meses (actual vs anterior), nada más que la diferencia de
 * egresos — la app de referencia (GASTOS) agrega acá un presupuesto diario proyectado, pero
 * eso depende de "hoy" dentro del mes en curso; se deja para una mejora posterior si hace
 * falta, no es parte de lo pedido para esta primera versión. */
export function calcularComparativaMensual(rows: LedgerRow[], mesActual: string, mesAnterior: string) {
  const egresosActual = totalPorTipo(
    rows.filter((r) => r.month === mesActual),
    "EGRESO"
  );
  const egresosAnterior = totalPorTipo(
    rows.filter((r) => r.month === mesAnterior),
    "EGRESO"
  );
  const diferencia = egresosActual - egresosAnterior;
  const variacionPorcentual = egresosAnterior > 0 ? (diferencia / egresosAnterior) * 100 : null;
  return { egresosActual, egresosAnterior, diferencia, variacionPorcentual };
}

/** Ordena la lista de deudas de mayor a menor cantidad de meses adeudados (el número que se ve
 * en cada fila); a igual cantidad, por apellido y después por actividad. */
export function ordenarDeudas<T extends { studentName: string; tipoArancelName: string; mesesAdeudados: number }>(
  rows: T[]
): T[] {
  return rows
    .slice()
    .sort(
      (a, b) =>
        b.mesesAdeudados - a.mesesAdeudados ||
        a.studentName.localeCompare(b.studentName, "es") ||
        a.tipoArancelName.localeCompare(b.tipoArancelName, "es")
    );
}

/** "Octubre, Noviembre y Diciembre 2026" — los meses adeudados de una fila, en orden. */
export function listarMeses(meses: string[]): string {
  const nombres = meses.map((m) => {
    const [year] = m.split("-");
    const texto = formatMonth(m);
    return { year, nombre: texto.replace(` ${year}`, "") };
  });
  const partes = nombres.map((n, i) => (i === nombres.length - 1 || n.year !== nombres[i + 1]!.year ? `${n.nombre} ${n.year}` : n.nombre));
  return partes.length <= 1 ? (partes[0] ?? "") : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}
