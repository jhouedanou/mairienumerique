/* Labels for the town hall's messages and for Vrai ou dohi, shared by the app and the admin. */

export const KINDS = {
  alerte: { label: "Alerte", prefix: "Alerte mairie", button: "Publier l’alerte partout", tone: "orange", placeholder: "Où, jusqu’à quand, et quoi faire" },
  info: { label: "Information", prefix: "Info mairie", button: "Publier l’information", tone: "green", placeholder: "Ce qui change, pour qui, à partir de quand" },
  rumeur: { label: "Réponse à une rumeur", prefix: "C’est pas dohi", button: "Publier la réponse", tone: "green", placeholder: "Le verdict, la preuve, et où la voir" },
} as const;
export type Kind = keyof typeof KINDS;

/** Voice languages. The agent says which language each recording is in; more can be added. */
export const LANGS: Record<string, string> = { dioula: "Dioula", baoule: "Baoulé", francais: "Français", bete: "Bété", senoufo: "Sénoufo" };
export function langLabel(code: string): string {
  return LANGS[code] ?? code.charAt(0).toUpperCase() + code.slice(1);
}
/** "en dioula", "en français" */
export function enLang(code: string): string {
  return `en ${langLabel(code).toLowerCase()}`;
}

export const VERDICTS = {
  a_verifier: { label: "On vérifie", stamp: "stamp--wait", filter: "encours" },
  vrai: { label: "Vrai", stamp: "stamp--vrai", filter: "vrai" },
  dohi: { label: "Dohi", stamp: "stamp--dohi", filter: "dohi" },
  rejete: { label: "Classée", stamp: "stamp--wait", filter: "" },
} as const;
export type Verdict = keyof typeof VERDICTS;

export function rumeurRef(numero: number): string {
  return `RUM-${String(numero).padStart(4, "0")}`;
}
