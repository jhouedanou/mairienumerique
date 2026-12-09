"use client";

import { useEffect } from "react";
import { sendReport } from "@/app/actions/incidents";
import { drop, pending, toForm } from "@/lib/offline-queue";
import { useApp } from "./AppProvider";

/** Sends the reports kept on the phone as soon as the network is back (and on each app start). */
export default function OfflineSender() {
  const { toast } = useApp();
  useEffect(() => {
    let busy = false;
    async function flush() {
      if (busy || !navigator.onLine || typeof indexedDB === "undefined") return;
      busy = true;
      try {
        const list = await pending();
        let sent = 0;
        for (const p of list) {
          try {
            const r = await sendReport(toForm(p));
            // Sent, or refused for good (bad data): either way it leaves the phone.
            if (r.ok || !/session/i.test(r.error)) await drop(p.clientId);
            if (r.ok) sent++;
          } catch {
            break; // network dropped again
          }
        }
        if (sent) toast(sent > 1 ? `${sent} signalements gardés sur le téléphone sont partis.` : "Votre signalement gardé sur le téléphone est parti.");
      } catch {
      } finally {
        busy = false;
      }
    }
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [toast]);
  return null;
}
