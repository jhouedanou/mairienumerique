/* Real places of the demo commune, Koumassi (Abidjan), from OpenStreetMap (Nominatim, December 2026).
   Every coordinate below was checked to fall on a street, not in the lagoon. */

export const COMMUNE = "Koumassi";

export type Quartier = { slug: string; name: string; lat: number; lng: number };

// The four quartiers shown in the demos, then the others.
export const QUARTIERS: Quartier[] = [
  { slug: "remblais", name: "Remblais", lat: 5.2965, lng: -3.9615 },
  { slug: "sicogi", name: "Sicogi", lat: 5.2834, lng: -3.965 },
  { slug: "prodomo", name: "Prodomo", lat: 5.2998, lng: -3.9497 },
  { slug: "campement", name: "Campement", lat: 5.3056, lng: -3.9363 },
  { slug: "haoussabougou", name: "Haoussabougou", lat: 5.2899, lng: -3.9695 },
  { slug: "divo", name: "Divo", lat: 5.3058, lng: -3.951 },
  { slug: "fanny", name: "Fanny", lat: 5.3121, lng: -3.9451 },
  { slug: "soweto", name: "Soweto", lat: 5.2856, lng: -3.9516 },
  { slug: "ancien-koumassi", name: "Ancien Koumassi", lat: 5.278, lng: -3.97 },
];

export const QUARTIER_NAMES = QUARTIERS.map((q) => q.name);

/** Landmarks used by the demo data. */
export const PLACES = {
  grandMarche: { name: "Grand Marché de Koumassi", quartier: "Remblais", lat: 5.29288, lng: -3.96118, road: "Rue Monseigneur Joseph Akichi" },
  hopital: { name: "Hôpital général de Koumassi", quartier: "Sicogi", lat: 5.28732, lng: -3.96953, road: "Rue de l’Ordre" },
  ecoleMondon: { name: "Groupe scolaire Mondon", quartier: "Remblais", lat: 5.295, lng: -3.96376, road: "Avenue Paul Akoto Yao" },
  centreSante: { name: "Centre de santé urbain de Koumassi", quartier: "Soweto", lat: 5.28309, lng: -3.95058, road: "Rue Ahissa Joseph" },
  mairie: { name: "Mairie de Koumassi", quartier: "Haoussabougou", lat: 5.28987, lng: -3.96956, road: "Avenue des Métiers" },
} as const;

/** The quartier whose centre is nearest (good enough to file a report; the resident never types it). */
export function nearestQuartier(lat: number, lng: number): string {
  let best = QUARTIERS[0];
  let d = Infinity;
  for (const q of QUARTIERS) {
    const x = (q.lat - lat) ** 2 + ((q.lng - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (x < d) {
      d = x;
      best = q;
    }
  }
  return best.name;
}
