import { inBounds } from "@/lib/incidents";
import { nearestQuartier } from "@/lib/koumassi";

/*
 * "Lieu détecté": the street and quartier under the pin, from OpenStreetMap (Nominatim).
 * Nominatim's rules: a real User-Agent, at most one request per second, results cached.
 * Without network or an answer, the quartier alone is returned.
 */

const cache = new Map<string, string>();
let last = 0;
let queue: Promise<unknown> = Promise.resolve();

async function reverse(lat: number, lng: number): Promise<string | null> {
  const run = queue.then(async () => {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    const u = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=fr&lat=${lat}&lon=${lng}`;
    const r = await fetch(u, { headers: { "User-Agent": "cestpasdohi-demo/1.0" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { address?: Record<string, string>; name?: string };
    const a = j.address ?? {};
    return a.road ?? a.pedestrian ?? a.footway ?? a.square ?? j.name ?? null;
  });
  queue = run.catch(() => null);
  return run.catch(() => null);
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lat = Number(q.get("lat"));
  const lng = Number(q.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inBounds([lat, lng])) {
    return Response.json({ error: "Hors de la commune." }, { status: 400 });
  }
  const quartier = nearestQuartier(lat, lng);
  // ~10 m grid: neighbouring pins share the answer.
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  let road = cache.get(key);
  if (road === undefined) {
    road = (await reverse(lat, lng)) ?? "";
    if (cache.size > 2000) cache.clear();
    cache.set(key, road);
  }
  return Response.json({ road: road || null, quartier, label: road ? `${road}, ${quartier}` : `${quartier}, Koumassi` }, { headers: { "Cache-Control": "public, max-age=86400" } });
}
