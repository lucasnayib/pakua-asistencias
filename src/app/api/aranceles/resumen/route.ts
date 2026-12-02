import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { currentMonth, previousMonth } from "@/lib/aranceles-calc";
import { getLedgerRows } from "@/lib/aranceles-server";

// Devuelve las filas de caja (LedgerRow) de los dos meses (el elegido y el anterior, para la
// comparación), ya normalizadas del lado del servidor: cada entrega de cuota cuenta en el mes
// en que se cobró (ver getLedgerRows). El cliente arma los KPIs/desgloses con
// src/lib/aranceles-calc.ts.
export async function GET(request: NextRequest) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;

  const month = request.nextUrl.searchParams.get("month") || currentMonth();

  // "all" = histórico completo, sin recorte por mes (botón "Ver todo" del Resumen): no hay
  // "mes anterior" con el que comparar, así que prevMonth va null y el cliente oculta esa
  // tarjeta comparativa.
  if (month === "all") {
    const rows = await getLedgerRows(session.adminId, null);
    return NextResponse.json({ month: "all", prevMonth: null, rows });
  }

  const prevMonth = previousMonth(month);
  const rows = await getLedgerRows(session.adminId, [month, prevMonth]);
  return NextResponse.json({ month, prevMonth, rows });
}
