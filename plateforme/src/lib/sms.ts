/* Sending the login code by SMS.
   In development the code is printed in the server terminal.
   In production, plug the chosen SMS provider (Orange SMS API, MTN, Twilio...) here. */

export async function sendSms(to: string, text: string) {
  const provider = process.env.SMS_PROVIDER ?? (process.env.NODE_ENV === "production" ? "" : "console");

  if (provider === "console") {
    console.log(`\n[SMS → ${to}] ${text}\n`);
    return;
  }

  throw new Error("Aucun fournisseur SMS configuré (SMS_PROVIDER).");
}
