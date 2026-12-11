import { formatDateEs } from "@/lib/time";
import { graduacionRank } from "@/lib/graduacion-rank";
import { splitActivityTitleLevel } from "@/lib/itinerancia-planilla";
import { buildPlanillaPdfBuffer, MIN_PLANILLA_PDF_ROWS, type PlanillaPdfColumn } from "@/lib/export/itinerancia-pdf-table";
import type { StudentExportRow } from "@/lib/export/students-excel";

// Única planilla de Compensatorios/Seminario (se sacó la versión Excel que hubo antes, a pedido
// del usuario, para no mantener dos formatos). Ver itinerancia-pdf-table.ts para el armado de
// página/estilo, compartido con itinerancia-curso-pdf.ts.
const COLUMNS: PlanillaPdfColumn[] = [
  { header: "Fecha", percent: 7.3 },
  { header: "Alumno\n(Apellido y Nombre)", percent: 14.5 },
  { header: "Grado y Puntas", percent: 6.1 },
  { header: "Orientador", percent: 9.7 },
  { header: "Maestro", percent: 14.5 },
  { header: "Mejoramiento de:", percent: 15.8 },
  { header: "N°", percent: 3.6 },
  { header: "Abono\n(Fecha-Recibo)", percent: 9.7 },
  { header: "DNI", percent: 7.9 },
  { header: "Firma", percent: 10.9 },
];

/** Planilla de asistencia de Compensatorios/Seminario en PDF: una fila por alumno presente, con
 * maestro, mejoramiento de y nivel ya cargados; abono y firma quedan en blanco. Si hay menos de
 * 13 alumnos, rellena con filas vacías hasta llegar a ese mínimo. */
export function buildItineranciaCompensatorioPdfBuffer(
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
  const { nombre: actividadNombre, nivel } = splitActivityTitleLevel(activityTitle);

  const body: string[][] = sortedRows.map((r) => [
    activityDateLabel,
    `${r.lastName}, ${r.firstName}`,
    r.graduacion ?? "",
    r.orientadorName ?? "",
    maestroItinerante ?? "",
    actividadNombre,
    nivel,
    "", // Abono: se completa a mano
    r.dni ?? "",
    "", // Firma: se completa a mano
  ]);
  while (body.length < MIN_PLANILLA_PDF_ROWS) body.push(Array(COLUMNS.length).fill(""));

  return buildPlanillaPdfBuffer(pageTitle, COLUMNS, body);
}
