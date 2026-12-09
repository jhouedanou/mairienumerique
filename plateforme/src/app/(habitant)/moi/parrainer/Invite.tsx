"use client";

import { useApp } from "@/components/app/AppProvider";
import { Icon } from "@/components/Sprite";

export default function Invite({ code, url }: { code: string; url: string }) {
  const { toast } = useApp();
  const copy = async (t: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(t);
      toast(ok);
    } catch {
      toast(`Copie impossible. ${t}`);
    }
  };
  const text = `Je suis sur C’est pas dohi, l’application de la mairie de Koumassi : alertes, vrai ou dohi, signalements. Rejoins-moi : ${url}`;
  return (
    <>
      <button className="code" onClick={() => copy(code, "Code copié.")}>
        <span className="small">Votre code</span>
        <b className="mono">{code}</b>
        <span className="code-copy">
          <Icon name="i-copy" /> Copier
        </span>
      </button>
      <a className="btn btn--green btn--block" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener" onClick={() => toast("WhatsApp s’ouvre avec votre invitation.")}>
        <Icon name="i-chat" /> Partager par WhatsApp
      </a>
      <button className="btn btn--outline btn--block" onClick={() => copy(url, "Lien d’invitation copié.")}>
        <Icon name="i-copy" /> Copier le lien d’invitation
      </button>
    </>
  );
}
