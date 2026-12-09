/* Côte d'Ivoire numbers: 10 digits since 2021 (01, 05, 07, 21, 25, 27...), stored as +225XXXXXXXXXX. */

export function normalizePhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (d.startsWith("+225")) d = d.slice(4);
  else if (d.startsWith("225") && d.length === 13) d = d.slice(3);
  d = d.replace(/\D/g, "");
  return /^\d{10}$/.test(d) ? "+225" + d : null;
}

export function isIvorianPhone(p: string): boolean {
  return /^\+225\d{10}$/.test(p);
}

export function formatPhone(p: string | null | undefined): string {
  if (!p) return "";
  const d = p.replace(/^\+225/, "");
  return d.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
}
