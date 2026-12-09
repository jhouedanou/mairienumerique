"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Recording = { blob: Blob; url: string; seconds: number };

function mime(): string {
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) return t;
  }
  return "";
}

/**
 * Records from the microphone (residents' voice notes, agents' voice messages).
 * stop() resolves with the recording; the hard limit keeps uploads under the 4 MB file cap.
 */
export function useRecorder(maxSeconds = 120) {
  const [on, setOn] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const done = useRef<((r: Recording | null) => void) | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = useCallback(() => {
    if (tick.current) clearInterval(tick.current);
    rec.current?.stream.getTracks().forEach((t) => t.stop());
    rec.current = null;
    setOn(false);
  }, []);

  const stop = useCallback((): Promise<Recording | null> => {
    const r = rec.current;
    if (!r || r.state === "inactive") return Promise.resolve(null);
    return new Promise((ok) => {
      done.current = ok;
      r.stop();
    });
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Ce téléphone ne permet pas d’enregistrer ici.");
      return false;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Micro refusé. Autorisez-le dans les réglages du navigateur.");
      return false;
    }
    const type = mime();
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    const t0 = Date.now();
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      const blob = new Blob(chunks, { type: (r.mimeType || "audio/webm").split(";")[0] });
      const out = blob.size ? { blob, url: URL.createObjectURL(blob), seconds: Math.max(1, Math.round((Date.now() - t0) / 1000)) } : null;
      cleanup();
      done.current?.(out);
      done.current = null;
    };
    rec.current = r;
    r.start(1000);
    setSeconds(0);
    setOn(true);
    tick.current = setInterval(() => {
      const s = Math.round((Date.now() - t0) / 1000);
      setSeconds(s);
      if (s >= maxSeconds) r.stop();
    }, 500);
    return true;
  }, [cleanup, maxSeconds]);

  useEffect(() => () => {
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
    cleanup();
  }, [cleanup]);

  return { on, seconds, error, start, stop };
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
