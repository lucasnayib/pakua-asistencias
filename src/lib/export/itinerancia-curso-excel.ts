import ExcelJS from "exceljs";
import path from "node:path";
import { formatDateEs } from "@/lib/time";
import { graduacionRank } from "@/lib/graduacion-rank";
import { sanitizeExportCell } from "@/lib/export/sanitize";
import { splitActivityTitleLevel } from "@/lib/itinerancia-planilla";
import type { StudentExportRow } from "@/lib/export/students-excel";

const TEMPLATE_PATH = path.join(process.cwd(), "src", "lib", "export", "templates", "itinerancia-curso.xlsx");

// La plantilla real ya trae el cuadro dibujado (encabezado en la fila 4-5, filas de datos con
// borde desde la 6 hasta la 28 = 23 alumnos antes de necesitar más filas) — se escribe encima de
// esas celdas en vez de armar la tabla desde cero, así se conserva el diseño tal cual nos lo
// pasaron.
const FIRST_DATA_ROW = 6;
const LAST_TEMPLATE_ROW_WITH_BORDER = 28;
// Columnas de la plantilla (ver fila de encabezado): 1 Fecha, 2 Alumno, 3 Grado y Puntas,
// 4 Orientador, 5 Maestro Cursillista, 6 Curso/Clase Esp., 7 Nivel, 8 Abono, 9 DNI, 10 Firma.
const COL = {
  fecha: 1,
  alumno: 2,
  graduacion: 3,
  orientador: 4,
  maestro: 5,
  curso: 6,
  nivel: 7,
  dni: 9,
} as const;

/** Planilla de asistencia de Curso/Clases Especiales: llena la plantilla real con una fila por
 * alumno presente (alumno, graduación, orientador, DNI, fecha, maestro itinerante a cargo, y
 * nombre/nivel de la actividad — ver splitActivityTitle) — el resto de las columnas (abono,
 * firma) queda en blanco para completar a mano. */
export async function buildItineranciaCursoExcelBuffer(
  rows: StudentExportRow[],
  activityDate: string,
  activityTitle: string,
  maestroItinerante?: string | null
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(TEMPLATE_PATH);
  const sheet = workbook.worksheets[0]!;

  const sortedRows = [...rows].sort(
    (a, b) => graduacionRank(a.graduacion) - graduacionRank(b.graduacion) || a.lastName.localeCompare(b.lastName, "es")
  );

  const activityDateLabel = formatDateEs(activityDate);
  const { nombre: curso, nivel } = splitActivityTitleLevel(activityTitle);
  // Estilo (bordes) de las filas que la plantilla ya trae dibujadas, para clonarlo si hace falta
  // agregar más filas de las que vienen precargadas.
  const templateRowStyles = Array.from({ length: 10 }, (_, i) => sheet.getRow(FIRST_DATA_ROW).getCell(i + 1).style);

  sortedRows.forEach((studentRow, i) => {
    const rowNumber = FIRST_DATA_ROW + i;
    const row = sheet.getRow(rowNumber);
    if (rowNumber > LAST_TEMPLATE_ROW_WITH_BORDER) {
      templateRowStyles.forEach((style, colIndex) => {
        row.getCell(colIndex + 1).style = style;
      });
    }
    row.getCell(COL.fecha).value = activityDateLabel;
    row.getCell(COL.alumno).value = sanitizeExportCell(`${studentRow.lastName}, ${studentRow.firstName}`);
    row.getCell(COL.graduacion).value = studentRow.graduacion ? sanitizeExportCell(studentRow.graduacion) : "";
    row.getCell(COL.orientador).value = studentRow.orientadorName ? sanitizeExportCell(studentRow.orientadorName) : "";
    row.getCell(COL.maestro).value = maestroItinerante ? sanitizeExportCell(maestroItinerante) : "";
    row.getCell(COL.curso).value = sanitizeExportCell(curso);
    row.getCell(COL.nivel).value = nivel ? sanitizeExportCell(nivel) : "";
    row.getCell(COL.dni).value = studentRow.dni ?? "";
    row.commit();
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
