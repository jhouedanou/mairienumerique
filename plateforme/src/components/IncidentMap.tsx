"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { Circle, CircleMarker, Map as LMap, Marker } from "leaflet";
import type { MapIncident } from "@/lib/queries";
import type { Fix } from "@/lib/use-position";
import { CATEGORIES, mapBounds, STATUSES, type Category } from "@/lib/incidents";

export const STATUS_COLOR: Record<string, string> = {
  a_confirmer: "#6b6584",
  confirme: "#ff6b1a",
  verifie: "#00874f",
  en_cours: "#00874f",
  traite: "#005c36",
  rejete: "#d92d20",
};

type Props =
  | { mode: "zone"; center: [number, number]; radius: number; label: string }
  | { mode: "view"; incidents: MapIncident[]; center: [number, number]; hrefBase?: string; small?: boolean; shapes?: boolean; label: string }
  | {
      mode: "pick";
      center: [number, number];
      value: [number, number] | null;
      onPick: (p: [number, number]) => void;
      /** The phone's latest reading: shown as a blue dot with its accuracy, and the map follows it. */
      gps?: Fix | null;
      label: string;
    };

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/** OpenStreetMap through Leaflet. View mode shows the incidents; pick mode places one draggable pin. */
export default function IncidentMap(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const pin = useRef<Marker | null>(null);
  const me = useRef<{ dot: CircleMarker; ring: Circle } | null>(null);
  const place = useRef<((ll: [number, number]) => void) | null>(null);
  const showGps = useRef<((f: Fix) => void) | null>(null);
  const propsRef = useRef(props);
  useLayoutEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    let off = false;
    let ro: ResizeObserver | null = null;
    (async () => {
      const L = (await import("leaflet")).default;
      if (off || !box.current || map.current) return;
      const p = propsRef.current;
      const b = L.latLngBounds(mapBounds()).pad(0.25);
      const m = L.map(box.current, { scrollWheelZoom: false, maxBounds: b, maxBoundsViscosity: 0.8, minZoom: 12 });
      m.setView(p.mode === "pick" && p.value ? p.value : p.center, p.mode === "pick" && p.value ? 17 : 15);
      L.tileLayer(TILES, { maxZoom: 19, attribution: "© contributeurs OpenStreetMap" }).addTo(m);
      map.current = m;
      // The container can change size after mount (fonts, styles arriving): keep the tiles aligned,
      // and redo the initial framing until the resident moves the map.
      let fit: (() => void) | null = null;
      let touched = false;
      m.once("dragstart", () => (touched = true));
      box.current.addEventListener("pointerdown", () => (touched = true), { once: true });
      ro = new ResizeObserver(() => {
        m.invalidateSize();
        if (fit && !touched) fit();
      });
      ro.observe(box.current);

      if (p.mode === "zone") {
        // An alert's area: the orange zone of the prototype's alert map.
        L.circle(p.center, { radius: p.radius * 1.7, stroke: false, fillColor: "#ff6b1a", fillOpacity: 0.22, interactive: false }).addTo(m);
        const z = L.circle(p.center, { radius: p.radius, color: "#ff6b1a", weight: 2, fillColor: "#ff6b1a", fillOpacity: 0.35, interactive: false, className: "pulse-zone" }).addTo(m);
        fit = () => m.fitBounds(z.getBounds(), { padding: [24, 24], maxZoom: 17 });
        fit();
        return;
      }

      if (p.mode === "view") {
        const pts: [number, number][] = [];
        for (const i of p.incidents) {
          // The mayor's map: one shape per kind (round: rubbish, square: breakdowns, big round: floods).
          const kind = i.category === "ordures" ? "ord" : i.category === "rue_inondee" ? "ino" : "pan";
          const c = p.shapes
            ? L.marker([i.lat, i.lng], {
                icon: L.divIcon({ className: "pin-wrap", html: `<span class="pin pin--${kind}" style="--x:50;--y:50"></span>`, iconSize: [28, 28] }),
                title: i.title,
              }).addTo(m)
            : L.circleMarker([i.lat, i.lng], {
                radius: 10,
                color: "#fffdf8",
                weight: 3,
                fillColor: STATUS_COLOR[i.status] ?? "#6b6584",
                fillOpacity: 1,
              }).addTo(m);
          const a = document.createElement("a");
          a.href = p.hrefBase ? `${p.hrefBase}/${i.id}` : `#${i.id}`;
          a.textContent = i.title;
          const s = document.createElement("div");
          s.textContent = `${CATEGORIES[i.category as Category]?.label ?? ""} · ${STATUSES[i.status].label}`;
          const wrap = document.createElement("div");
          wrap.append(a, s);
          c.bindPopup(wrap);
          pts.push([i.lat, i.lng]);
        }
        if (pts.length > 1) fit = () => m.fitBounds(pts, { padding: [24, 24], maxZoom: 16 });
        else if (pts.length === 1) fit = () => m.setView(pts[0], 16);
        fit?.();
        return;
      }

      const icon = L.divIcon({
        className: "",
        html: '<svg width="36" height="44" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 29s-10-9-10-16a10 10 0 1 1 20 0c0 7-10 16-10 16z" fill="#ff6b1a" stroke="#fffdf8" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#fffdf8"/></svg>',
        iconSize: [36, 44],
        iconAnchor: [18, 44],
      });
      place.current = (ll) => {
        if (!pin.current) {
          pin.current = L.marker(ll, { icon, draggable: true, keyboard: true, title: "Position de l’incident", zIndexOffset: 1000 }).addTo(m);
          pin.current.on("dragend", () => {
            const q = pin.current!.getLatLng();
            (propsRef.current as Extract<Props, { mode: "pick" }>).onPick([q.lat, q.lng]);
          });
        } else pin.current.setLatLng(ll);
      };
      showGps.current = (f) => {
        const ll: [number, number] = [f.lat, f.lng];
        // Outside the commune: nothing to show on this map (the form explains why).
        if (!b.contains(ll)) return;
        if (!me.current) {
          me.current = {
            ring: L.circle(ll, { radius: f.accuracy, color: "#2f6f82", weight: 1, fillColor: "#9fd0dc", fillOpacity: 0.25, interactive: false }).addTo(m),
            dot: L.circleMarker(ll, { radius: 8, color: "#fffdf8", weight: 3, fillColor: "#2f6f82", fillOpacity: 1, interactive: false }).addTo(m),
          };
        } else {
          me.current.ring.setLatLng(ll).setRadius(f.accuracy);
          me.current.dot.setLatLng(ll);
        }
        // Zoom to fit the accuracy circle, close enough to see the street.
        m.flyTo(ll, f.accuracy > 300 ? 15 : f.accuracy > 80 ? 16 : 18, { duration: 0.6 });
      };
      m.on("click", (e) => {
        const ll: [number, number] = [e.latlng.lat, e.latlng.lng];
        place.current!(ll);
        (propsRef.current as Extract<Props, { mode: "pick" }>).onPick(ll);
      });
      // A reading or a pin may have arrived while Leaflet was loading.
      if (p.gps) showGps.current(p.gps);
      if (p.value) place.current(p.value);
    })();
    return () => {
      off = true;
      ro?.disconnect();
      map.current?.remove();
      map.current = null;
      pin.current = null;
      me.current = null;
      place.current = null;
      showGps.current = null;
    };
  }, []);

  // Each new GPS reading (even with the same coordinates) recentres the map.
  const gps = props.mode === "pick" ? props.gps : null;
  useEffect(() => {
    if (gps && showGps.current) showGps.current(gps);
  }, [gps?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the chosen position (GPS, a tap, or the field being edited).
  const value = props.mode === "pick" ? props.value : null;
  useEffect(() => {
    if (value && place.current) place.current(value);
  }, [value?.[0], value?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={box}
      className={`map${props.mode === "view" && props.small ? " map--small" : ""}${props.mode === "zone" ? " map--alert" : ""}${props.mode === "pick" ? " map--pick" : ""}${props.mode === "view" && props.shapes ? " map--big" : ""}`}
      role="region"
      aria-label={props.label}
    />
  );
}
