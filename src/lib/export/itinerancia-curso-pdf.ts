import { formatDateEs } from "@/lib/time";
import { graduacionRank } from "@/lib/graduacion-rank";
import { splitActivityTitleLevel } from "@/lib/itinerancia-planilla";
import { buildPlanillaPdfBuffer, MIN_PLANILLA_PDF_ROWS, type PlanillaPdfColumn } from "@/lib/export/itinerancia-pdf-table";
import type { StudentExportRow } from "@/lib/export/students-excel";

// Única planilla de Curso/Clases Especiales (se sacó la versión Excel que llenaba la plantilla
// real que nos habían pasado, a pedido del usuario, para no mantener dos formatos). Ver
// itinerancia-pdf-table.ts para el armado de página/estilo, compartido con
// itinerancia-compensatorio-pdf.ts.
const COLUMNS: PlanillaPdfColumn[] = [
  { header: "Fecha", percent: 7.3 },
  { header: "Alumno\n(Apellido y Nombre)", percent: 14.5 },
  { header: "Grado y Puntas", percent: 6.1 },
  { header: "Orientador", percent: 9.7 },
  { header: "Maestro Cursillista", percent: 14.5 },
  { header: "Curso/Clase Esp.", percent: 15.8 },
  { header: "Nivel", percent: 3.6 },
  { header: "Abono\n(Fecha-Recibo)", percent: 9.7 },
  { header: "DNI", percent: 7.9 },
  { header: "Firma", percent: 10.9 },
];

/** Planilla de asistencia de Curso/Clases Especiales en PDF: una fila por alumno presente, con
 * maestro, curso/clase especial y nivel ya cargados; abono y firma quedan en blanco. Si hay menos
 * de 13 alumnos, rellena con filas vacías hasta llegar a ese mínimo. */
export function buildItineranciaCursoPdfBuffer(
  rows: StudentExportRow[],
  activityDate: string,
  pageTitle: string,
  activityTitle: string,
  maestroItinerante?: string | null
): Buffer {
  const sortedRows = [...rows].sort(
    (a, b) => graduacionRank(a.graduacion) - graduacionRank(b.graduacion) || a.lastName.localeCompare(b.lastName, "es")
  );

  const activityDateLabel = formatDateEs(activityDate);
  const { nombre: curso, nivel } = splitActivityTitleLevel(activityTitle);

  const body: string[][] = sortedRows.map((r) => [
    activityDateLabel,
    `${r.lastName}, ${r.firstName}`,
    r.graduacion ?? "",
    r.orientadorName ?? "",
    maestroItinerante ?? "",
    curso,
    nivel,
    "", // Abono: se completa a mano
    r.dni ?? "",
    "", // Firma: se completa a mano
  ]);
  while (body.length < MIN_PLANILLA_PDF_ROWS) body.push(Array(COLUMNS.length).fill(""));

  return buildPlanillaPdfBuffer(pageTitle, COLUMNS, body);
}
