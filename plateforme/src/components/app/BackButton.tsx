"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/Sprite";

/** "Retour": back in history when the resident came from the app, else to a sensible parent. */
export default function BackButton({ fallback = "/", label = "Retour", icon = "i-back" }: { fallback?: string; label?: string; icon?: string }) {
  const router = useRouter();
  return (
    <button
      className="icon-btn"
      aria-label={label}
      onClick={() => {
        const internal = document.referrer && new URL(document.referrer).origin === location.origin;
        if (internal && history.length > 1) router.back();
        else router.push(fallback);
      }}
    >
      <Icon name={icon} />
    </button>
  );
}
