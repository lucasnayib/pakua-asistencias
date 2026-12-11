import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// Dibuja la tabla A4 horizontal que comparten las planillas en PDF de Itinerancias
// (Compensatorios/Seminario y Curso/Clases Especiales): mismo tamaño de página, márgenes, alto de
// fila, estilo de encabezado y bordes — solo cambian las columnas y los datos de cada fila, que
// arma cada llamador.
const PT_PER_CM = 28.3465;
const MARGIN_X = 1 * PT_PER_CM; // 1 cm izquierda/derecha
const MARGIN_Y = 1.5 * PT_PER_CM; // 1.5 cm arriba/abajo
const ROW_HEIGHT = 1.2 * PT_PER_CM; // ~34pt, igual para encabezado y filas de datos
export const MIN_PLANILLA_PDF_ROWS = 13; // mínimo de filas en blanco para completar a mano

const DARK_HEADER = [38, 38, 38] as [number, number, number]; // #262626
const BORDER_COLOR = [0, 0, 0] as [number, number, number];

export type PlanillaPdfColumn = { header: string; percent: number }; // percent: % del ancho útil, deben sumar 100

/** Planilla de asistencia en PDF (A4 horizontal), pensada para imprimir y completar a mano en el
 * evento. `columns` define el ancho relativo y el encabezado de cada columna; `body` ya viene
 * armado por el llamador (una fila por alumno, en el mismo orden que `columns`), incluyendo el
 * relleno hasta MIN_PLANILLA_PDF_ROWS si hace falta. */
export function buildPlanillaPdfBuffer(pageTitle: string, columns: PlanillaPdfColumn[], body: string[][]): Buffer {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const usableWidth = pageWidth - MARGIN_X * 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(pageTitle.toUpperCase(), pageWidth / 2, MARGIN_Y + 10, { align: "center" });

  const columnStyles: Record<number, { cellWidth: number }> = {};
  columns.forEach((col, i) => {
    columnStyles[i] = { cellWidth: (col.percent / 100) * usableWidth };
  });

  autoTable(doc, {
    // Debajo del título queda el espacio de una fila antes de que arranque la tabla.
    startY: MARGIN_Y + ROW_HEIGHT,
    margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_Y, bottom: MARGIN_Y },
    theme: "grid",
    showHead: "everyPage",
    // Evita que una fila quede cortada a la mitad entre una página y la siguiente — si no entra
    // completa, pasa entera a la próxima.
    rowPageBreak: "avoid",
    head: [columns.map((c) => c.header)],
    body,
    styles: {
      minCellHeight: ROW_HEIGHT,
      halign: "center",
      valign: "middle",
      lineWidth: 0.6,
      lineColor: BORDER_COLOR,
      fontSize: 8.5,
      textColor: [0, 0, 0],
      cellPadding: 3,
      overflow: "linebreak",
    },
    headStyles: {
      minCellHeight: ROW_HEIGHT,
      fillColor: DARK_HEADER,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    columnStyles,
  });

  return Buffer.from(doc.output("arraybuffer"));
}
