/**
 * Qué formato de planilla evaluatoria le corresponde a cada categoría de actividad — ver
 * src/app/api/itinerancias/activities/[id]/registrations/export/route.ts. Este archivo no
 * importa nada de servidor (igual que itinerancia-period.ts) para poder usarse también desde
 * componentes cliente.
 */
export type PlanillaFormat = "pdf-evaluacion" | "xlsx-compensatorio" | "xlsx-curso";

export function planillaFormatForCategory(category: string): PlanillaFormat {
  if (category === "CURSO" || category === "CLASES_ESPECIALES") return "xlsx-curso";
  if (category === "EVALUACION") return "pdf-evaluacion";
  // SEMINARIO y COMPENSATORIOS comparten la misma planilla.
  return "xlsx-compensatorio";
}

/** "Cuerpo a Cuerpo 2" → nombre "Cuerpo a Cuerpo", nivel "2" — separa el número de nivel al
 * final del nombre de la actividad para que vaya en su propia columna de la planilla (Nivel/N°).
 * Si el título no termina en un número, queda entero en "nombre" y "nivel" vacío. */
export function splitActivityTitleLevel(title: string): { nombre: string; nivel: string } {
  const match = title.match(/^(.*?)\s*(\d+)$/);
  if (!match) return { nombre: title, nivel: "" };
  return { nombre: match[1]!.trim(), nivel: match[2]! };
}
