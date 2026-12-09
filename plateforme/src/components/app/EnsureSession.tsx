"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { claimReferral } from "@/app/actions/profil";
import { startSession } from "@/lib/start-session";

/**
 * "Gratuit, sans inscription": the first visit creates the resident's account on this phone,
 * silently. A neighbour's invitation link (?parrain=CODE) is credited right after.
 */
export default function EnsureSession({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    const code = new URLSearchParams(location.search).get("parrain");
    if (code) sessionStorage.setItem("cpd-parrain", code);
    if (signedIn || done.current) return;
    done.current = true;
    (async () => {
      const err = await startSession();
      if (err) return;
      const c = sessionStorage.getItem("cpd-parrain");
      if (c) {
        await claimReferral(c);
        sessionStorage.removeItem("cpd-parrain");
      }
      router.refresh();
    })();
  }, [signedIn, router]);
  return null;
}
