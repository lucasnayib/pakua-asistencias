import { copyFile, mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

// Fuera de /public a propósito: Next.js 16 sólo sirve estáticamente los archivos
// de /public que existían al momento del build, así que las fotos subidas en
// runtime se sirven dinámicamente vía /api/uploads/[grupo]/[filename] (route.ts).
export const STUDENT_PHOTOS_DIR = path.join(process.cwd(), "storage", "uploads", "students");
export const ORIENTADOR_PHOTOS_DIR = path.join(process.cwd(), "storage", "uploads", "orientadores");
export const ADMIN_PHOTOS_DIR = path.join(process.cwd(), "storage", "uploads", "admins");

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};
const MAX_SIZE_BYTES = 5 * 1024 * 1024;
// Lado más largo al que se redimensiona cualquier foto subida antes de guardarla: de sobra para
// verla grande en el lightbox, sin arrastrar los varios MB que trae sin tocar una foto de cámara
// de celular — eso es lo que hacía pesada a la lista de Alumnos, que muestra decenas de estas a
// la vez como miniaturas chiquitas (ver StudentAvatarImage, que ya no pasa por el optimizador de
// imágenes de Next porque ese no decodifica HEIC).
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 82;

export class UploadError extends Error {}

async function savePhoto(file: File, dir: string): Promise<string> {
  if (!(file.type in ALLOWED_TYPES)) {
    throw new UploadError("Formato de imagen no soportado. Usá JPG, PNG o WEBP.");
  }
  if (file.size > MAX_SIZE_BYTES) {
    throw new UploadError("La imagen supera los 5MB permitidos.");
  }

  await mkdir(dir, { recursive: true });

  let extension = ALLOWED_TYPES[file.type];
  let buffer = Buffer.from(await file.arrayBuffer());

  // HEIC (el formato por default de la cámara del iPhone) no lo puede decodificar el
  // optimizador de imágenes de Next ni la mayoría de los navegadores fuera de Apple/Windows con
  // el códec instalado — se convierte acá a JPEG una sola vez, al subir la foto, para que el
  // archivo guardado funcione en cualquier lado sin depender de eso. Import dinámico a propósito:
  // esta librería trae un WASM de varios MB que si no se haría cargar en cualquier ruta que solo
  // lee datos de alumnos/orientadores (GET /api/students, etc.), aunque nadie esté subiendo nada.
  if (file.type === "image/heic") {
    try {
      const { default: convertHeic } = await import("heic-convert");
      buffer = Buffer.from(await convertHeic({ buffer, format: "JPEG", quality: 0.9 }));
      extension = "jpg";
    } catch {
      throw new UploadError("No se pudo procesar esta foto HEIC. Probá sacarle una captura o exportarla como JPG.");
    }
  }

  // Redimensiona/comprime cualquier foto (ya convertida de HEIC o no) antes de guardarla — sharp
  // decodifica JPEG/PNG/WEBP sin problema (nunca fue el formato lo que fallaba, solo HEIC), así
  // que esto no reintroduce el bug de fotos rotas. Si por lo que sea no puede procesar este
  // archivo puntual, se guarda tal cual vino en vez de bloquear la subida por una optimización
  // que no es crítica.
  try {
    const sharp = (await import("sharp")).default;
    buffer = Buffer.from(
      await sharp(buffer)
        .rotate()
        .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: JPEG_QUALITY })
        .toBuffer()
    );
    extension = "jpg";
  } catch {
    // sigue con el buffer/extensión que ya tenía
  }

  const filename = `${randomUUID()}.${extension}`;
  await writeFile(path.join(dir, filename), buffer);

  return filename;
}

async function deletePhoto(dir: string, prefix: string, photoUrl: string | null | undefined): Promise<void> {
  if (!photoUrl || !photoUrl.startsWith(prefix)) return;
  const filename = photoUrl.slice(prefix.length);
  try {
    await unlink(path.join(dir, filename));
  } catch {
    // el archivo ya no existe o nunca existió: no es un error para el caller
  }
}

/** Guarda la foto de un alumno y devuelve la URL pública (servida por una API route). */
export async function saveStudentPhoto(file: File): Promise<string> {
  const filename = await savePhoto(file, STUDENT_PHOTOS_DIR);
  return `/api/uploads/students/${filename}`;
}

/** Borra una foto previa de alumno. No lanza si el archivo no existe. */
export async function deleteStudentPhoto(photoUrl: string | null | undefined): Promise<void> {
  await deletePhoto(STUDENT_PHOTOS_DIR, "/api/uploads/students/", photoUrl);
}

/**
 * Copia la foto de un alumno a un archivo nuevo (nombre distinto, mismo directorio) y
 * devuelve su propia URL. Se usa al migrar un alumno a otra escuela: reusar la URL original
 * acoplaría el archivo a dos alumnos con ciclos de vida independientes — si uno edita o
 * borra su foto después, el otro se quedaría sin la suya. Devuelve null si no había foto
 * para copiar.
 */
export async function copyStudentPhoto(photoUrl: string | null | undefined): Promise<string | null> {
  const prefix = "/api/uploads/students/";
  if (!photoUrl || !photoUrl.startsWith(prefix)) return null;

  const sourceFilename = photoUrl.slice(prefix.length);
  const extension = sourceFilename.split(".").pop() ?? "jpg";
  const newFilename = `${randomUUID()}.${extension}`;

  await mkdir(STUDENT_PHOTOS_DIR, { recursive: true });
  await copyFile(path.join(STUDENT_PHOTOS_DIR, sourceFilename), path.join(STUDENT_PHOTOS_DIR, newFilename));

  return `${prefix}${newFilename}`;
}

/** Guarda la foto de un orientador y devuelve la URL pública (servida por una API route). */
export async function saveOrientadorPhoto(file: File): Promise<string> {
  const filename = await savePhoto(file, ORIENTADOR_PHOTOS_DIR);
  return `/api/uploads/orientadores/${filename}`;
}

/** Borra una foto previa de orientador. No lanza si el archivo no existe. */
export async function deleteOrientadorPhoto(photoUrl: string | null | undefined): Promise<void> {
  await deletePhoto(ORIENTADOR_PHOTOS_DIR, "/api/uploads/orientadores/", photoUrl);
}

/** Guarda la foto de perfil de un admin y devuelve la URL pública (servida por una API route). */
export async function saveAdminPhoto(file: File): Promise<string> {
  const filename = await savePhoto(file, ADMIN_PHOTOS_DIR);
  return `/api/uploads/admins/${filename}`;
}

/** Borra una foto previa de perfil de admin. No lanza si el archivo no existe. */
export async function deleteAdminPhoto(photoUrl: string | null | undefined): Promise<void> {
  await deletePhoto(ADMIN_PHOTOS_DIR, "/api/uploads/admins/", photoUrl);
}
