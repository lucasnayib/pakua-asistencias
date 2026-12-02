import ExcelJS from "exceljs";
import { sanitizeExportCell } from "@/lib/export/sanitize";
import { calcularKpis, formatMoney, type LedgerRow } from "@/lib/aranceles-calc";
import type { MovimientoRow } from "@/lib/aranceles-server";

export async function buildArancelesExcelBuffer(month: string | null, rows: MovimientoRow[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Pakua — Sistema de Asistencias";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(month ? `Movimientos ${month}` : "Todos los movimientos");
  sheet.columns = [
    { header: "Fecha", key: "date", width: 12 },
    { header: "Tipo", key: "tipo", width: 10 },
    { header: "Categoría", key: "categoria", width: 18 },
    { header: "Concepto", key: "concepto", width: 40 },
    { header: "Monto", key: "amount", width: 14 },
    { header: "Estado", key: "estado", width: 12 },
    { header: "N.° recibo", key: "numero", width: 14 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { vertical: "middle" };
  sheet.autoFilter = { from: "A1", to: "G1" };
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  // Más nuevo primero, igual que en la pantalla.
  for (const row of rows) {
    sheet.addRow({
      date: row.date,
      tipo: row.tipo === "INGRESO" ? "Ingreso" : "Egreso",
      categoria: row.categoria,
      concepto: sanitizeExportCell(row.concepto),
      // Lo cobrado dentro del período exportado: una cuota pagada en partes en distintos meses
      // aporta a cada mes solo su entrega de ese mes (mismo criterio que el Resumen).
      amount: row.cobradoEnPeriodo,
      estado: estadoExcel(row),
      numero: row.numero,
    });
  }
  sheet.getColumn("amount").numFmt = "#,##0";

  // Mismos totales que el Resumen (calcularKpis): solo lo PAGADO cuenta, y de las categorías
  // con porcentaje variable (ej. FEDERACION) solo entra la parte que es ingreso propio.
  const ledger: LedgerRow[] = rows.map((r) => ({
    tipo: r.tipo,
    categoria: r.categoria,
    concepto: r.concepto,
    amount: r.cobradoEnPeriodo,
    month: month ?? r.date.slice(0, 7),
    estado: r.estado,
    escuelaPorcentaje: r.escuelaPorcentaje,
  }));
  const { ingresosTotales: ingresos, egresosTotales: egresos } = calcularKpis(ledger);

  sheet.addRow({});
  const totalsFirstRow = sheet.rowCount + 1;
  sheet.addRow({ concepto: "Ingresos totales (pagado)", amount: ingresos });
  sheet.addRow({ concepto: "Egresos totales (pagado)", amount: egresos });
  sheet.addRow({ concepto: "Saldo", amount: ingresos - egresos });
  for (let i = totalsFirstRow; i <= sheet.rowCount; i++) {
    sheet.getRow(i).font = { bold: true };
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function estadoExcel(row: MovimientoRow): string {
  if (row.estado !== "PAGADO") return "No pagado";
  if (row.estadoCuota === "PARCIAL") {
    return row.montoRestante != null ? `Parcial (falta ${formatMoney(row.montoRestante)})` : "Parcial";
  }
  return "Pagado";
}
