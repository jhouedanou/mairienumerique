import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/* Incident photos.
   With BLOB_READ_WRITE_TOKEN (Vercel Blob), photos go to the blob store.
   Without it, in development, they are written to public/uploads. */

const MAX = 4 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function savePhoto(file: File): Promise<string> {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Format de photo non accepté (JPEG, PNG ou WebP).");
  if (file.size > MAX) throw new Error("Photo trop lourde (4 Mo au plus).");
  const name = `incidents/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(name, file, { access: "public", contentType: file.type });
    return blob.url;
  }
  if (process.env.NODE_ENV === "production") throw new Error("Stockage des photos non configuré (BLOB_READ_WRITE_TOKEN).");

  const dest = path.join(process.cwd(), "public", "uploads", name);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, Buffer.from(await file.arrayBuffer()));
  return `/uploads/${name}`;
}
