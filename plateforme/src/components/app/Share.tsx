"use client";

import { useState } from "react";
import { Icon } from "@/components/Sprite";
import { useApp, Sheet } from "./AppProvider";

/* "Prévenir les voisins": WhatsApp, Vocal, Copier (prototype #sheet-share).
   WhatsApp opens with the message ready; "Vocal" sends the link to the voice message; "Copier" copies the link. */

const wa = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function useShare() {
  const [open, setOpen] = useState(false);
  return { open, show: () => setOpen(true), close: () => setOpen(false) };
}

export function ShareSheet({ open, onClose, text, url, voiceUrl }: { open: boolean; onClose: () => void; text: string; url: string; voiceUrl?: string | null }) {
  const { toast } = useApp();
  return (
    <Sheet id="share" open={open} onClose={onClose} title="Prévenir les voisins" sub="Ils reçoivent le message, même sans l’application.">
      <div className="share-grid">
        <a
          href={wa(`${text} ${url}`)}
          target="_blank"
          rel="noopener"
          onClick={() => {
            onClose();
            toast("WhatsApp s’ouvre avec le message.");
          }}
        >
          <span className="sh sh--green">
            <Icon name="i-chat" />
          </span>
          WhatsApp
        </a>
        {voiceUrl ? (
          <a
            href={wa(`Écoutez le message vocal de la mairie : ${voiceUrl.startsWith("http") ? voiceUrl : location.origin + voiceUrl}`)}
            target="_blank"
            rel="noopener"
            onClick={() => {
              onClose();
              toast("WhatsApp s’ouvre avec le message vocal.");
            }}
          >
            <span className="sh sh--orange">
              <Icon name="i-speaker" />
            </span>
            Vocal
          </a>
        ) : (
          <button disabled aria-disabled="true" title="Pas de message vocal pour celui-ci">
            <span className="sh sh--orange" style={{ opacity: 0.4 }}>
              <Icon name="i-speaker" />
            </span>
            Vocal
          </button>
        )}
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              toast("Lien copié.");
            } catch {
              toast("Copie impossible. Le lien : " + url);
            }
            onClose();
          }}
        >
          <span className="sh">
            <Icon name="i-copy" />
          </span>
          Copier
        </button>
      </div>
    </Sheet>
  );
}

/** An icon (topbar) or a full button that opens the share sheet. */
export function ShareButton({ text, url, voiceUrl, variant = "icon", label = "Partager" }: { text: string; url: string; voiceUrl?: string | null; variant?: "icon" | "block" | "half"; label?: string }) {
  const sh = useShare();
  return (
    <>
      {variant === "icon" ? (
        <button className="icon-btn" onClick={sh.show} aria-label={label}>
          <Icon name="i-share" />
        </button>
      ) : (
        <button className={variant === "block" ? "btn btn--green btn--block" : "btn btn--green"} onClick={sh.show}>
          <Icon name="i-share" /> {label}
        </button>
      )}
      <ShareSheet open={sh.open} onClose={sh.close} text={text} url={url} voiceUrl={voiceUrl} />
    </>
  );
}
