"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Sprite";

/* The prototype's shared chrome: the toast (2.6 s), the audio bar, and bottom sheets. */

type Ctx = {
  toast: (msg: string) => void;
  /** Plays a voice message; the orange bar shows "label" while it plays. */
  play: (url: string, label: string) => void;
  stop: () => void;
  playing: string | null;
};
const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}

export default function AppProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState("");
  const [on, setOn] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((m: string) => {
    setMsg(m);
    setOn(true);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setOn(false), 2600);
  }, []);

  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const stop = useCallback(() => {
    audio.current?.pause();
    setPlaying(null);
    setLabel("Lecture arrêtée");
  }, []);
  const play = useCallback(
    (url: string, l: string) => {
      if (!audio.current) audio.current = new Audio();
      const a = audio.current;
      if (playing === url && !a.paused) return stop();
      a.src = url;
      a.onended = () => setPlaying(null);
      a.onerror = () => {
        setPlaying(null);
        toast("Le message vocal ne se charge pas. Vérifiez la connexion.");
      };
      a.play().then(
        () => {
          setPlaying(url);
          setLabel(l);
        },
        () => toast("Lecture impossible sur ce téléphone."),
      );
    },
    [playing, stop, toast],
  );
  useEffect(() => () => audio.current?.pause(), []);

  return (
    <AppCtx.Provider value={{ toast, play, stop, playing }}>
      {children}
      <div className={`toast${on ? " is-on" : ""}`} role="status" aria-live="polite">{msg}</div>
      <div className={`audio-bar${playing ? " is-on" : ""}`} aria-hidden={!playing}>
        <span className="ab-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span className="ab-label">{label}</span>
        <button className="ab-x" onClick={stop} aria-label="Arrêter la lecture" tabIndex={playing ? 0 : -1}>
          <Icon name="i-x" />
        </button>
      </div>
    </AppCtx.Provider>
  );
}

/** A bottom sheet (dialog): Escape closes, focus stays inside, a tap on the scrim closes. */
export function Sheet({ open, onClose, title, sub, children, id }: { open: boolean; onClose: () => void; title: string; sub?: string; children: React.ReactNode; id: string }) {
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement;
    const el = box.current!;
    queueMicrotask(() => (el.querySelector<HTMLElement>("textarea, input, button:not([data-x])") ?? el).focus());
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      const f = [...el.querySelectorAll<HTMLElement>("button, a[href], textarea, input, select")].filter((x) => !x.hasAttribute("disabled"));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
        e.preventDefault();
        f[0].focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      (back.current as HTMLElement | null)?.focus?.();
    };
  }, [open, onClose]);
  return (
    <>
      <div className="scrim" style={open ? { opacity: 1, pointerEvents: "auto" } : undefined} onClick={onClose} aria-hidden="true" />
      <div ref={box} className={`sheet${open ? " is-open" : ""}`} role="dialog" aria-modal="true" aria-labelledby={`t-${id}`} inert={!open} tabIndex={-1}>
        <i className="grab" aria-hidden="true"></i>
        <div className="sheet-head">
          <h2 className="h-sm" id={`t-${id}`}>{title}</h2>
          <button className="icon-btn" data-x onClick={onClose} aria-label="Fermer">
            <Icon name="i-x" />
          </button>
        </div>
        {sub && <p className="small muted">{sub}</p>}
        {children}
      </div>
    </>
  );
}
