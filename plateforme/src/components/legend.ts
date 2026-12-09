import type { Status } from "@/lib/incidents";

// Same colours as the map pins (IncidentMap's STATUS_COLOR), kept here so server pages can use them.
export const STATUS_LEGEND: [Status, string][] = [
  ["a_confirmer", "#6b6584"],
  ["confirme", "#ff6b1a"],
  ["verifie", "#00874f"],
  ["en_cours", "#a33b00"],
  ["traite", "#005c36"],
];
