"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/Sprite";

/* The prototype's three states (app.css "states"): empty, loading, error. Texts are passed verbatim. */

export function Empty({ icon, title, text, action }: { icon: string; title: string; text: string; action?: { label: string; href?: string; onClick?: () => void; tone?: "green" | "ink" } }) {
  return (
    <div className="state state--empty is-on">
      <Icon name={icon} />
      <b>{title}</b>
      <p>{text}</p>
      {action &&
        (action.href ? (
          <Link className={`btn btn--${action.tone ?? "green"} btn--sm`} href={action.href}>
            {action.label}
          </Link>
        ) : (
          <button className={`btn btn--${action.tone ?? "green"} btn--sm`} onClick={action.onClick}>
            {action.label}
          </button>
        ))}
    </div>
  );
}

export function Loading({ title, text = "Sur un réseau lent, cela peut prendre quelques secondes." }: { title: string; text?: string }) {
  return (
    <div className="state state--loading is-on" role="status">
      <Icon name="i-clock" />
      <b>{title}</b>
      <p>{text}</p>
    </div>
  );
}

/** Used by error.tsx files: "Réessayer" re-renders the segment (reset) and refreshes the server data. */
export function ErrorState({ title, text = "Pas de connexion. Vérifiez le réseau, puis réessayez.", reset }: { title: string; text?: string; reset: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="state state--error is-on" role="alert">
      <Icon name="i-x" />
      <b>{title}</b>
      <p>{text}</p>
      <button
        className={`btn btn--ink btn--sm${pending ? " is-loading" : ""}`}
        onClick={() =>
          start(() => {
            router.refresh();
            reset();
          })
        }
      >
        Réessayer
      </button>
    </div>
  );
}
