/* WhatsApp without an API: wa.me links open WhatsApp with a message already written.
   The person still taps "send" themselves. */

/** Share a message: the person picks the contacts or the group. */
export function waShare(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Write to one number (stored as +225XXXXXXXXXX). */
export function waTo(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/** The site's public address, for links inside messages. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
