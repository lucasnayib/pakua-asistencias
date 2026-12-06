import ExcelJS from "exceljs";
import { formatDateEs } from "@/lib/time";
import { graduacionRank } from "@/lib/graduacion-rank";
import { sanitizeExportCell } from "@/lib/export/sanitize";
import { splitActivityTitleLevel } from "@/lib/itinerancia-planilla";
import type { StudentExportRow } from "@/lib/export/students-excel";

// Reemplaza a itinerancia-compensatorio-pdf.ts: misma tabla (mismas columnas y mismo criterio de
// orden), pero armada como planilla Excel en vez de PDF, a pedido del usuario — no hay plantilla
// real para Compensatorio/Seminario (a diferencia de Curso), así que se arma la hoja por código.
const HEADER_ROW = 3;
const FIRST_DATA_ROW = HEADER_ROW + 1;
// Filas en blanco con borde más allá de los alumnos ya inscriptos, para poder sumar a mano a
// quien se presente en el evento sin estar anotado de antemano (igual que el PDF, que dibuja la
// grilla completa de la página aunque haya menos alumnos que filas disponibles).
const MIN_BLANK_ROWS = 10;

const COLUMNS: { header: string; width: number; key: keyof typeof COL }[] = [
  { header: "Fecha", width: 11, key: "fecha" },
  { header: "Alumno\n(Apellido y Nombre)", width: 26, key: "alumno" },
  { header: "Grado y Puntas", width: 16, key: "graduacion" },
  { header: "Orientador", width: 18, key: "orientador" },
  { header: "Maestro", width: 16, key: "maestro" },
  { header: "Mejoramiento de:", width: 20, key: "actividad" },
  { header: "N°", width: 6, key: "nivel" },
  { header: "Abono\n(Fecha-Recibo)", width: 16, key: "abono" },
  { header: "DNI", width: 12, key: "dni" },
  { header: "Firma", width: 16, key: "firma" },
];

const COL = {
  fecha: 1,
  alumno: 2,
  graduacion: 3,
  orientador: 4,
  maestro: 5,
  actividad: 6,
  nivel: 7,
  abono: 8,
  dni: 9,
  firma: 10,
} as const;

const THIN_BORDER = { style: "thin" as const, color: { argb: "FF1A1A1A" } };
const ALL_BORDERS = { top: THIN_BORDER, left: THIN_BORDER, bottom: THIN_BORDER, right: THIN_BORDER };

/** Planilla de asistencia de Compensatorios/Seminario en Excel: una fila por alumno presente,
 * con los datos que ya tenemos (alumno, graduación, orientador, DNI, maestro itinerante) y el
 * resto de las columnas en blanco para completar a mano en el evento (mejoramiento de, abono,
 * firma quedan vacíos salvo el nombre/nivel de la actividad, que sí completamos). */
export async function buildItineranciaCompensatorioExcelBuffer(
  rows: StudentExportRow[],
  activityDate: string,
  pageTitle: string,
  activityTitle: string,
  maestroItinerante?: string | null
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Planilla");

  sheet.columns = COLUMNS.map((c) => ({ width: c.width }));

  const titleRow = sheet.getRow(1);
  titleRow.getCell(1).value = pageTitle;
  titleRow.getCell(1).font = { bold: true, size: 14 };
  titleRow.getCell(1).alignment = { horizontal: "center" };
  sheet.mergeCells(1, 1, 1, COLUMNS.length);
  titleRow.height = 22;

  const headerRow = sheet.getRow(HEADER_ROW);
  COLUMNS.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A1A1A" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = ALL_BORDERS;
  });
  headerRow.height = 30;

  const sortedRows = [...rows].sort(
    (a, b) => graduacionRank(a.graduacion) - graduacionRank(b.graduacion) || a.lastName.localeCompare(b.lastName, "es")
  );

  const activityDateLabel = formatDateEs(activityDate);
  const { nombre: actividadNombre, nivel } = splitActivityTitleLevel(activityTitle);
  const totalRows = Math.max(sortedRows.length + MIN_BLANK_ROWS, MIN_BLANK_ROWS);

  for (let i = 0; i < totalRows; i++) {
    const row = sheet.getRow(FIRST_DATA_ROW + i);
    const studentRow = sortedRows[i];
    if (studentRow) {
      row.getCell(COL.fecha).value = activityDateLabel;
      row.getCell(COL.alumno).value = sanitizeExportCell(`${studentRow.lastName}, ${studentRow.firstName}`);
      row.getCell(COL.graduacion).value = studentRow.graduacion ? sanitizeExportCell(studentRow.graduacion) : "";
      row.getCell(COL.orientador).value = studentRow.orientadorName
        ? sanitizeExportCell(studentRow.orientadorName)
        : "";
      row.getCell(COL.maestro).value = maestroItinerante ? sanitizeExportCell(maestroItinerante) : "";
      row.getCell(COL.actividad).value = sanitizeExportCell(actividadNombre);
      row.getCell(COL.nivel).value = nivel ? sanitizeExportCell(nivel) : "";
      row.getCell(COL.dni).value = studentRow.dni ?? "";
    }
    for (let c = 1; c <= COLUMNS.length; c++) {
      row.getCell(c).border = ALL_BORDERS;
    }
    row.commit();
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
