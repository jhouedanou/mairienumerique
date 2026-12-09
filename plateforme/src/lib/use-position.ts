"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Fix = { lat: number; lng: number; accuracy: number; n: number };
export type PositionState =
  | { status: "idle" | "busy"; fix: Fix | null; error?: undefined }
  | { status: "ok"; fix: Fix; error?: undefined }
  | { status: "error"; fix: Fix | null; error: string };

const GOOD_ENOUGH = 25; // metres: stop listening once the phone is this precise
const MAX_WAIT = 15_000;

function message(e: GeolocationPositionError | "insecure" | "absent"): string {
  if (e === "insecure") return "La localisation est bloquée sur une adresse non sécurisée (http). Ouvrez l’application en https, ou touchez la carte.";
  if (e === "absent") return "Ce téléphone ne donne pas sa position. Touchez la carte pour placer l’incident.";
  if (e.code === e.PERMISSION_DENIED) return "Localisation refusée. Autorisez-la dans les réglages du navigateur, ou touchez la carte.";
  if (e.code === e.TIMEOUT) return "Position introuvable pour l’instant. Réessayez dehors, ou touchez la carte.";
  return "Position indisponible. Activez la localisation du téléphone, ou touchez la carte.";
}

/**
 * Asks the phone for its position and keeps the most precise reading for up to 15 s.
 * Every call to locate() produces a new fix number, so the map recentres even if the
 * coordinates did not change.
 */
export function usePosition(auto = true) {
  const [state, setState] = useState<PositionState>({ status: auto ? "busy" : "idle", fix: null });
  const watch = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const n = useRef(0);
  const fixes = useRef(0);

  const stop = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    if (timer.current) clearTimeout(timer.current);
    watch.current = null;
    timer.current = null;
  }, []);

  const locate = useCallback(() => {
    stop();
    if (!window.isSecureContext) return setState((s) => ({ status: "error", fix: s.fix, error: message("insecure") }));
    if (!("geolocation" in navigator)) return setState((s) => ({ status: "error", fix: s.fix, error: message("absent") }));
    const run = ++n.current;
    let best: Fix | null = null;
    setState((s) => ({ status: "busy", fix: s.fix }));

    const done = () => {
      stop();
      if (best) setState({ status: "ok", fix: best });
    };
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        if (run !== n.current) return;
        const { latitude: lat, longitude: lng, accuracy } = p.coords;
        // First reading, or a more precise one: show it at once.
        if (!best || accuracy < best.accuracy) {
          best = { lat, lng, accuracy, n: ++fixes.current };
          setState({ status: accuracy <= GOOD_ENOUGH ? "ok" : "busy", fix: best });
        }
        if (accuracy <= GOOD_ENOUGH) done();
      },
      (e) => {
        if (run !== n.current) return;
        stop();
        // A precise reading already arrived: keep it rather than showing an error.
        if (best) setState({ status: "ok", fix: best });
        else setState((s) => ({ status: "error", fix: s.fix, error: message(e) }));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: MAX_WAIT },
    );
    timer.current = setTimeout(() => {
      if (best) done();
      else {
        stop();
        setState((s) => ({ status: "error", fix: s.fix, error: message({ code: 3, TIMEOUT: 3, PERMISSION_DENIED: 1 } as GeolocationPositionError) }));
      }
    }, MAX_WAIT);
  }, [stop]);

  useEffect(() => {
    if (auto) queueMicrotask(locate);
    return stop;
  }, [auto, locate, stop]);

  return { ...state, locate };
}
