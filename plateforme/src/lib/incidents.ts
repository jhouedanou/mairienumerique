/* Labels and rules shared by the resident app and the admin. */

export const CATEGORIES = {
  ordures: { label: "Ordures", service: "Propreté" },
  inondation: { label: "Inondation", service: "Voirie" },
  eclairage: { label: "Éclairage", service: "Éclairage public" },
  voirie: { label: "Route abîmée", service: "Voirie" },
  eau: { label: "Fuite d’eau", service: "Eau" },
  electricite: { label: "Câble, électricité", service: "Électricité" },
  securite: { label: "Danger, sécurité", service: "Police municipale" },
  autre: { label: "Autre", service: "Accueil" },
} as const;
export type Category = keyof typeof CATEGORIES;

export const STATUSES = {
  a_confirmer: { label: "À confirmer", tone: "gris" },
  confirme: { label: "Confirmé par les voisins", tone: "orange" },
  verifie: { label: "Vérifié par la mairie", tone: "vert" },
  en_cours: { label: "En cours", tone: "orange" },
  traite: { label: "Traité", tone: "vert" },
  rejete: { label: "Classé", tone: "rouge" },
} as const;
export type Status = keyof typeof STATUSES;

// Statuses an agent can set, in the order of the work.
export const STAFF_STATUSES: Status[] = ["verifie", "en_cours", "traite", "rejete"];

// Neighbours needed before the town hall sends an agent.
export const CONFIRMATIONS_NEEDED = 3;

// Default map centre: the commune (override with NEXT_PUBLIC_MAP_CENTER="lat,lng").
export function mapCenter(): [number, number] {
  const v = process.env.NEXT_PUBLIC_MAP_CENTER;
  if (v) {
    const [a, b] = v.split(",").map(Number);
    if (Number.isFinite(a) && Number.isFinite(b)) return [a, b];
  }
  return [5.3364, -4.0267]; // Abidjan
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
