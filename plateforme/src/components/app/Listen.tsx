"use client";

import { useState } from "react";
import { Icon } from "@/components/Sprite";
import { enLang, langLabel } from "@/lib/alertes";
import { useApp } from "./AppProvider";

export type Track = { lang: string; url: string; seconds: number | null };

function pick(tracks: Track[], pref?: string | null) {
  return tracks.find((t) => t.lang === pref) ?? tracks.find((t) => t.lang === "dioula") ?? tracks[0];
}

/** "Écouter en dioula": a small button (home alert card, answer screen). */
export function ListenButton({ tracks, pref, what, className = "btn btn--ink btn--sm", label }: { tracks: Track[]; pref?: string | null; what: string; className?: string; label?: string }) {
  const { play, playing } = useApp();
  const t = pick(tracks, pref);
  if (!t) return null;
  const on = playing === t.url;
  return (
    <button className={className} onClick={() => play(t.url, `${what}, ${enLang(t.lang)}`)} aria-pressed={on}>
      <Icon name={on ? "i-pause" : "i-speaker"} /> {label ?? `Écouter ${enLang(t.lang)}`}
    </button>
  );
}

/** The alert's player: play/pause, waveform, duration, then one chip per recorded language. */
export function Player({ tracks, pref, what }: { tracks: Track[]; pref?: string | null; what: string }) {
  const { play, playing } = useApp();
  const [lang, setLang] = useState(pick(tracks, pref)?.lang);
  if (!tracks.length) return null;
  const t = tracks.find((x) => x.lang === lang) ?? tracks[0];
  const on = playing === t.url;
  const dur = t.seconds ? `${Math.floor(t.seconds / 60)}:${String(t.seconds % 60).padStart(2, "0")}` : "";
  return (
    <>
      <div className={`player${on ? " is-playing" : ""}`} data-player>
        <button className="player-btn" onClick={() => play(t.url, `${what}, ${enLang(t.lang)}`)} aria-label={on ? "Mettre en pause" : "Écouter l’alerte"}>
          <Icon name="i-play" className="ic-play" />
          <Icon name="i-pause" className="ic-pause" />
        </button>
        <div className="player-main">
          <b>Écouter l’alerte</b>
          <div className="wave" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i}></i>
            ))}
          </div>
        </div>
        <span className="mono small">{dur}</span>
      </div>
      {tracks.length > 1 && (
        <div className="langs" role="group" aria-label="Langue du message">
          {tracks.map((x) => (
            <button key={x.lang} className="lang" aria-pressed={x.lang === t.lang} onClick={() => setLang(x.lang)}>
              {langLabel(x.lang)}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
