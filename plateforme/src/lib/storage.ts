import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/* Incident photos and verdict proofs.
   With BLOB_READ_WRITE_TOKEN (Vercel Blob), photos go to the blob store.
   Without it, in development, they are written to public/uploads. */

const MAX = 4 * 1024 * 1024; // the server action limit is 5 MB
const IMAGES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const DOCS: Record<string, string> = { ...IMAGES, "application/pdf": "pdf" };

export function savePhoto(file: File): Promise<string> {
  return saveFile(file, "incidents", IMAGES, "Format de photo non accepté (JPEG, PNG ou WebP).");
}

const AUDIO: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/wav": "wav" };

/** A voice message: an agent's recording (alert, answer) or a resident's note. */
export function saveAudio(file: File): Promise<string> {
  const type = file.type.split(";")[0];
  const f = type === file.type ? file : new File([file], file.name, { type });
  return saveFile(f, "vocal", AUDIO, "Format audio non accepté (webm, ogg, mp3, m4a).");
}

/** A proof for a verdict: a PDF (decree, notice) or a photo. */
export function saveProof(file: File): Promise<string> {
  return saveFile(file, "preuves", DOCS, "Format non accepté (PDF, JPEG, PNG ou WebP).");
}

async function saveFile(file: File, folder: string, types: Record<string, string>, badType: string): Promise<string> {
  const ext = types[file.type];
  if (!ext) throw new Error(badType);
  if (file.size > MAX) throw new Error("Fichier trop lourd (4 Mo au plus).");
  const name = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(name, file, { access: "public", contentType: file.type });
    return blob.url;
  }
  if (process.env.NODE_ENV === "production") throw new Error("Stockage des fichiers non configuré (BLOB_READ_WRITE_TOKEN).");

  const dest = path.join(process.cwd(), "public", "uploads", name);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, Buffer.from(await file.arrayBuffer()));
  return `/uploads/${name}`;
}
