import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, rename, rm, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { EVENTO_THUMBS_DIR } from "@/lib/encuentro-storage";

const execFileAsync = promisify(execFile);

// De sobra para un video de evento (minutos, no horas) — evita que un archivo rarísimo deje el
// proceso de aprobación colgado para siempre.
const TRANSCODE_TIMEOUT_MS = 10 * 60 * 1000;

export type VideoProcessResult = { ext: string; mime: string; size: number };

/**
 * Se llama una sola vez, al aprobar un video (ver pendientes/approve/route.ts) — nunca al
 * subirlo, para que el costo de procesar (puede tardar según la duración) lo pague esa acción
 * puntual y no cada carga de un invitado. Dos cosas, independientes entre sí:
 *
 * 1. Miniatura (un frame cerca del segundo 1, no el primero — en video de celular suele ser
 *    negro/transición), mismo formato/carpeta que las miniaturas de foto (ver
 *    assembleUploadSession en encuentro-upload.ts), así la grilla puede usar <img> para los
 *    dos tipos en vez de tener que montar un <video> por cada miniatura (eso era lo que hacía
 *    lenta la carga de la sección).
 * 2. Recodifica siempre a H.264/AAC en un .mp4: los celulares (sobre todo iPhone) graban en
 *    HEVC, que ffmpeg sí puede decodificar sin problema (a diferencia de los navegadores, que
 *    dependen de códecs del sistema operativo) pero que la mayoría de los navegadores no puede
 *    reproducir — eso era lo que se veía en negro en el visor. Se recodifica siempre, no solo
 *    cuando "hace falta", porque detectar el códec de origen de forma confiable necesitaría
 *    además ffprobe (otro binario pesado) — en un servidor propio sin límite de tiempo por
 *    request, el costo de recodificar un video ya compatible de más no es un problema real.
 *
 * Devuelve null si la recodificación falla (archivo corrupto, formato rarísimo, etc.): en ese
 * caso el video aprobado se queda con su archivo original tal cual estaba, sin romper la
 * aprobación — simplemente puede seguir sin reproducirse en algunos navegadores, igual que
 * antes de este cambio. La miniatura es independiente: si falla, la grilla cae al ícono de
 * reemplazo (mismo comportamiento que ya existía para "miniatura no generada").
 */
export async function processApprovedVideo(filePath: string, id: string): Promise<VideoProcessResult | null> {
  const ffmpegPath = (await import("ffmpeg-static")).default as unknown as string;

  await mkdir(EVENTO_THUMBS_DIR, { recursive: true });
  const thumbPath = path.join(EVENTO_THUMBS_DIR, `${id}.webp`);
  try {
    await execFileAsync(
      ffmpegPath,
      ["-y", "-ss", "1", "-i", filePath, "-frames:v", "1", "-vf", "scale=480:-1", thumbPath],
      { timeout: TRANSCODE_TIMEOUT_MS }
    );
  } catch {
    await rm(thumbPath, { force: true });
  }

  const outPath = `${filePath}.transcoded.mp4`;
  try {
    await execFileAsync(
      ffmpegPath,
      [
        "-y",
        "-i", filePath,
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "23",
        "-c:a", "aac",
        "-movflags", "+faststart",
        outPath,
      ],
      { timeout: TRANSCODE_TIMEOUT_MS }
    );

    const finalPath = filePath.replace(/\.[^.]+$/, ".mp4");
    await unlink(filePath).catch(() => {});
    await rename(outPath, finalPath);
    const info = await stat(finalPath);
    return { ext: "mp4", mime: "video/mp4", size: info.size };
  } catch {
    await rm(outPath, { force: true });
    return null;
  }
}
