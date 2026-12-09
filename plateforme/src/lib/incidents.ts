/* Labels and rules shared by the resident app and the admin. */

/* The prototype's categories (app/index.html, "C’est quoi, le problème ?"), each with its service. */
export const SERVICES = {
  proprete: { label: "Service propreté", short: "propreté", slaDays: 2 },
  assainissement: { label: "Assainissement", short: "assainissement", slaDays: 3 },
  eclairage: { label: "Éclairage public", short: "éclairage", slaDays: 7 },
  voirie: { label: "Voirie", short: "voirie", slaDays: 5 },
  accueil: { label: "Accueil de la mairie", short: "accueil", slaDays: 3 },
  communication: { label: "Service communication", short: "communication", slaDays: 1 },
} as const;
export type Service = keyof typeof SERVICES;

export const CATEGORIES = {
  ordures: { label: "Ordures", tile: "Ordures", sub: "Service propreté", icon: "i-trash", service: "proprete" },
  caniveau: { label: "Caniveau bouché", tile: "Caniveau bouché", sub: "Assainissement", icon: "i-drain", service: "assainissement" },
  lampadaire: { label: "Lampadaire en panne", tile: "Lampadaire", sub: "Éclairage", icon: "i-bulb", service: "eclairage" },
  rue_inondee: { label: "Rue inondée", tile: "Rue inondée", sub: "Voirie", icon: "i-wave", service: "voirie" },
  route: { label: "Route abîmée", tile: "Route abîmée", sub: "Voirie", icon: "i-road", service: "voirie" },
  autre: { label: "Autre", tile: "Autre", sub: "La mairie trie", icon: "i-dots", service: "accueil" },
} as const satisfies Record<string, { label: string; tile: string; sub: string; icon: string; service: Service }>;
export type Category = keyof typeof CATEGORIES;

export const STATUSES = {
  a_confirmer: { label: "À confirmer", tone: "grey", icon: "i-clock" },
  confirme: { label: "Confirmé par les voisins", tone: "orange", icon: "i-users" },
  verifie: { label: "Vérifié par la mairie", tone: "green", icon: "i-shield" },
  en_cours: { label: "En cours", tone: "orange", icon: "i-clock" },
  traite: { label: "Traité", tone: "green", icon: "i-check" },
  rejete: { label: "Classé", tone: "grey", icon: "i-x" },
} as const;
export type Status = keyof typeof STATUSES;

// Statuses an agent can set, in the order of the work.
export const STAFF_STATUSES: Status[] = ["verifie", "en_cours", "traite", "rejete"];
export const OPEN: Status[] = ["a_confirmer", "confirme", "verifie", "en_cours"];

/** The resident's follow-up: Reçu → Au service X → En cours → Traité (ticket and "Mes signalements"). */
export function trackStep(status: Status): number {
  return status === "traite" ? 4 : status === "en_cours" ? 3 : status === "verifie" ? 2 : 1;
}

/** Days past the service's deadline (negative: still on time). */
export function lateDays(category: Category, createdAt: Date, now = Date.now()): number {
  const sla = SERVICES[CATEGORIES[category].service].slaDays;
  return Math.floor((now - createdAt.getTime()) / 86_400_000) - sla;
}

// Neighbours needed before the town hall sends an agent.
export const CONFIRMATIONS_NEEDED = 3;

// Default map centre: the commune (override with NEXT_PUBLIC_MAP_CENTER="lat,lng").
export function mapCenter(): [number, number] {
  const v = process.env.NEXT_PUBLIC_MAP_CENTER;
  if (v) {
    const [a, b] = v.split(",").map(Number);
    if (Number.isFinite(a) && Number.isFinite(b)) return [a, b];
  }
  return [5.2927, -3.9586]; // Koumassi, Abidjan
}

/** The commune's bounding box [south, west, north, east]: the map stays inside, and a GPS fix outside is flagged. */
export function mapBounds(): [[number, number], [number, number]] {
  const v = process.env.NEXT_PUBLIC_MAP_BOUNDS?.split(",").map(Number);
  if (v?.length === 4 && v.every(Number.isFinite)) return [[v[0], v[1]], [v[2], v[3]]];
  return [[5.2735, -3.9751], [5.3224, -3.897]]; // Koumassi (OpenStreetMap)
}

export function inBounds([lat, lng]: [number, number], [[s, w], [n, e]] = mapBounds()): boolean {
  return lat >= s && lat <= n && lng >= w && lng <= e;
}

const fmtDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Africa/Abidjan" });
const fmtTime = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Abidjan" });
/** "21 h 32", as written in the prototype. */
export function hm(d: Date): string {
  return fmtTime.format(d).replace(":", " h ").replace(" h 00", " h");
}
/** "3 déc." */
export function day(d: Date): string {
  return fmtDay.format(d);
}
/** "3 déc. à 11 h 20" */
export function dayAt(d: Date): string {
  return `${day(d)} à ${hm(d)}`;
}
/** "2 h", "40 min", "1 j" : how long the town hall took. */
export function took(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} j`;
}

export function reference(numero: number, createdAt: Date): string {
  const yymm = `${String(createdAt.getFullYear()).slice(2)}${String(createdAt.getMonth() + 1).padStart(2, "0")}`;
  return `SIG-${yymm}-${String(numero).padStart(4, "0")}`;
}

const rtf = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
export function ago(d: Date): string {
  const s = (d.getTime() - Date.now()) / 1000;
  const steps: [number, Intl.RelativeTimeFormatUnit][] = [[60, "second"], [60, "minute"], [24, "hour"], [7, "day"], [4.35, "week"], [12, "month"]];
  let v = s;
  for (const [n, unit] of steps) {
    if (Math.abs(v) < n) return rtf.format(Math.round(v), unit);
    v /= n;
  }
  return rtf.format(Math.round(v), "year");
}

/** Ticket track (Reçu, Au service, En cours, Traité): index of the current step. */
export function trackIndex(status: Status): number {
  return status === "traite" ? 4 : status === "en_cours" ? 2 : 1;
}
/** Report progress bar, in percent. */
export const PROGRESS: Record<Status, number> = { a_confirmer: 15, confirme: 25, verifie: 35, en_cours: 60, traite: 100, rejete: 100 };

/** The categories a service handles (an agent sees their own service's reports). Null: all. */
export function categoriesOf(service: string | null | undefined): Category[] | null {
  if (!service || !(service in SERVICES)) return null;
  return (Object.keys(CATEGORIES) as Category[]).filter((c) => CATEGORIES[c].service === service);
}
