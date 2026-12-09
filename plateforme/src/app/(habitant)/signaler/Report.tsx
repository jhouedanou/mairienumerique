"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { sendReport } from "@/app/actions/incidents";
import { useApp } from "@/components/app/AppProvider";
import IncidentMap from "@/components/MapLoader";
import { Icon } from "@/components/Sprite";
import { CATEGORIES, inBounds, type Category } from "@/lib/incidents";
import { drop, keep, toForm, type Pending } from "@/lib/offline-queue";
import { usePosition } from "@/lib/use-position";
import { mmss, useRecorder, type Recording } from "@/lib/use-recorder";

/* Prototype screens signaler-1, -2, -3: photo, category, place. One page, three steps. */

const STEPS = ["Prenez une photo.", "C’est quoi, le problème ?", "C’est où ?"];
const MAX_PHOTO = 4 * 1024 * 1024;

/** Phones take 5 to 12 MB photos: shrink to 1600 px JPEG so they fit the upload limit and slow networks. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.82));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export default function Report({ center, mediator }: { center: [number, number]; mediator: boolean }) {
  const router = useRouter();
  const { toast } = useApp();
  const [step, setStep] = useState(0);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), [step]);

  // 1. Photo
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [flashOn, setFlashOn] = useState(false);
  const [flashAnim, setFlashAnim] = useState(false);
  async function onPhoto(f: File | undefined) {
    if (!f) return;
    const small = await shrink(f);
    if (small.size > MAX_PHOTO) return toast("Photo trop lourde. Reprenez-la.");
    setPhoto(small);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(small);
    });
    setFlashAnim(true);
    setTimeout(() => setFlashAnim(false), 500);
  }

  // 2. Category
  const [cat, setCat] = useState<Category>("ordures");

  // 3. Place
  const gps = usePosition(true);
  const [picked, setPin] = useState<[number, number] | null>(null);
  const [manual, setManual] = useState(false);
  const [lieu, setLieu] = useState("");
  const [editLieu, setEditLieu] = useState(false);
  const typedLieu = useRef(false);
  const [precision, setPrecision] = useState("");
  const [pour, setPour] = useState("");
  const mic = useRecorder(60);
  const [voice, setVoice] = useState<Recording | null>(null);
  const [sending, setSending] = useState(false);
  const [offline, setOffline] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // One id for this report, kept across retries: the server stores it once.
  const clientId = useRef("");

  const fix = gps.fix;
  const fixInside = fix ? inBounds([fix.lat, fix.lng]) : false;
  // The pin follows the phone until the resident moves it by hand.
  const fLat = fix?.lat, fLng = fix?.lng;
  const pin = useMemo<[number, number] | null>(() => (fLat != null && fLng != null && fixInside && !manual ? [fLat, fLng] : picked), [fLat, fLng, fixInside, manual, picked]);

  // Street name under the pin, unless the resident typed the place.
  useEffect(() => {
    if (!pin || typedLieu.current) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/lieu?lat=${pin[0].toFixed(5)}&lng=${pin[1].toFixed(5)}`, { signal: ctl.signal });
        if (r.ok) setLieu((await r.json()).label);
      } catch {}
    }, 400);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [pin]);

  function pick(p: [number, number]) {
    setManual(true);
    setPin(p);
  }

  async function toggleMic() {
    if (mic.on) {
      const r = await mic.stop();
      if (r) {
        setVoice(r);
        toast(`Message vocal ajouté (${mmss(r.seconds)}).`);
      }
    } else if (await mic.start()) toast("Enregistrement… Touchez encore le micro pour arrêter.");
  }
  useEffect(() => {
    if (mic.error) toast(mic.error);
  }, [mic.error, toast]);

  async function send() {
    if (!photo) return setStep(0);
    if (!pin) return setErr("Touchez la carte pour placer le problème, ou utilisez « Ma position ».");
    setErr(null);
    setOffline(false);
    setSending(true);
    const p: Pending = {
      clientId: (clientId.current ||= crypto.randomUUID()),
      fields: { category: cat, lat: String(pin[0]), lng: String(pin[1]), address: lieu, precision, ...(mediator && pour ? { pour } : {}) },
      photo,
      photoName: photo.name,
      voice: voice?.blob ?? null,
      savedAt: Date.now(),
    };
    try {
      if (!navigator.onLine) throw new Error("offline");
      const r = await sendReport(toForm(p));
      if (!r.ok) {
        setSending(false);
        return setErr(r.error);
      }
      await drop(p.clientId).catch(() => {});
      router.push(`/signaler/envoye/${r.id}`);
    } catch {
      // No network: kept on the phone, sent by OfflineSender when the network is back.
      await keep(p).catch(() => {});
      setSending(false);
      setOffline(true);
    }
  }

  const c = CATEGORIES[cat];
  const road = lieu.split(",")[0];
  const posMsg =
    gps.status === "error"
      ? gps.error
      : fix && !fixInside
        ? "Votre position semble hors de la commune. Touchez la carte pour placer le problème."
        : fix && fix.accuracy > 100 && !manual
          ? `Position approximative (à ${Math.round(fix.accuracy)} m près) : déplacez le repère.`
          : null;

  return (
    <section className="screen screen--flow is-active" aria-labelledby="h-sig">
      <header className="topbar">
        {step === 0 ? (
          <button className="icon-btn" onClick={() => router.push("/")} aria-label="Annuler le signalement">
            <Icon name="i-x" />
          </button>
        ) : (
          <button className="icon-btn" onClick={() => setStep(step - 1)} aria-label="Retour">
            <Icon name="i-back" />
          </button>
        )}
        <p className="topbar-title">Signaler, étape {step + 1} sur 3</p>
        <span className="steps" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <i key={i} className={i === step ? "is-on" : i < step ? "is-done" : undefined}></i>
          ))}
        </span>
      </header>
      <div className="body">
        <h1 className="h-lg screen-h" id="h-sig" tabIndex={-1} ref={head}>
          {STEPS[step]}
        </h1>

        {step === 0 && (
          <>
            <div className={`viewfinder${photo ? " has-photo" : ""}${flashAnim ? " is-flash" : ""}`} role="img" aria-label={photo ? "Photo du problème" : "Viseur : aucune photo pour l’instant"}>
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="scene photo-img" src={preview} alt="" />
              ) : (
                <button className="vf-empty" onClick={() => camera.current?.click()} tabIndex={-1} aria-hidden="true">
                  <Icon name="i-camera" />
                </button>
              )}
              <span className="vf-corner vf-tl"></span>
              <span className="vf-corner vf-tr"></span>
              <span className="vf-corner vf-bl"></span>
              <span className="vf-corner vf-br"></span>
              <span className="vf-flash"></span>
              <span className="vf-ok">
                <Icon name="i-check" /> Photo ajoutée
              </span>
            </div>
            <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
            <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
            <div className="shutter-row">
              <button className="ghost-round" onClick={() => gallery.current?.click()} aria-label="Choisir une photo dans la galerie">
                <Icon name="i-image" />
              </button>
              <button className="shutter" onClick={() => camera.current?.click()} aria-label="Prendre la photo">
                <i></i>
              </button>
              <button
                className="ghost-round"
                aria-pressed={flashOn}
                aria-label="Flash"
                onClick={() => {
                  setFlashOn(!flashOn);
                  toast(flashOn ? "Flash coupé." : "Flash : activez-le dans l’appareil photo qui s’ouvre.");
                }}
              >
                <Icon name="i-bolt" />
              </button>
            </div>
            <button className="btn btn--green btn--block" onClick={() => setStep(1)} disabled={!photo} aria-describedby="photo-hint">
              Continuer <Icon name="i-arrow" />
            </button>
            <p className="hint" id="photo-hint">
              {photo ? "Bonne photo. Reprenez-la si le problème ne se voit pas bien." : "Prenez la photo pour continuer."}
            </p>
          </>
        )}

        {step === 1 && (
          <>
            <div className="cats" role="group" aria-label="Type de problème">
              {(Object.keys(CATEGORIES) as Category[]).map((k) => (
                <button key={k} className="cat" aria-pressed={k === cat} onClick={() => setCat(k)}>
                  <Icon name={CATEGORIES[k].icon} />
                  <b>{CATEGORIES[k].tile}</b>
                  <span>{CATEGORIES[k].sub}</span>
                </button>
              ))}
            </div>
            <button className="btn btn--green btn--block" onClick={() => setStep(2)}>
              Continuer <Icon name="i-arrow" />
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div style={{ position: "relative" }}>
              <IncidentMap mode="pick" center={center} value={pin} onPick={pick} gps={fix} label={lieu ? `Position détectée : ${lieu}. Touchez la carte pour déplacer le repère.` : "Carte : touchez pour placer le problème"} />
              <button
                type="button"
                className="map-locate"
                onClick={() => {
                  setManual(false);
                  typedLieu.current = false;
                  gps.locate();
                }}
                disabled={gps.status === "busy"}
              >
                <Icon name="i-pin" /> {gps.status === "busy" ? "Recherche…" : "Ma position"}
              </button>
            </div>
            {posMsg && (
              <p className="field-error" data-on="" role="status">
                {posMsg}
              </p>
            )}
            <div className="field">
              <Icon name="i-pin" />
              <div>
                <label className="field-l" htmlFor="lieu">
                  Lieu détecté
                </label>
                <input
                  id="lieu"
                  type="text"
                  value={lieu}
                  placeholder={pin ? "Recherche du nom de la rue…" : "Touchez la carte"}
                  readOnly={!editLieu}
                  onChange={(e) => {
                    typedLieu.current = true;
                    setLieu(e.target.value);
                  }}
                  maxLength={200}
                />
              </div>
              <button
                className="link"
                onClick={() => {
                  setEditLieu(!editLieu);
                  if (!editLieu) setTimeout(() => document.getElementById("lieu")?.focus(), 0);
                }}
              >
                {editLieu ? "Valider" : "Modifier"}
              </button>
            </div>
            <div className="field">
              <div>
                <label className="field-l" htmlFor="precision">
                  Précision <em>(facultatif)</em>
                </label>
                <input id="precision" type="text" value={precision} onChange={(e) => setPrecision(e.target.value)} placeholder="Par exemple : devant l’école" maxLength={300} />
                {(mic.on || voice) && (
                  <span className="mono small">
                    {mic.on ? `Enregistrement ${mmss(mic.seconds)}` : `Message vocal ${mmss(voice!.seconds)} `}
                    {!mic.on && voice && (
                      <button className="link" onClick={() => setVoice(null)}>
                        Retirer
                      </button>
                    )}
                  </span>
                )}
              </div>
              <button className="mic" onClick={toggleMic} aria-pressed={mic.on} aria-label={mic.on ? "Arrêter l’enregistrement" : "Enregistrer un message vocal"}>
                <Icon name={mic.on ? "i-stop" : "i-mic"} />
              </button>
            </div>
            {mediator && (
              <div className="field">
                <Icon name="i-chat" />
                <div>
                  <label className="field-l" htmlFor="pour">
                    WhatsApp de l’habitant <em>(facultatif)</em>
                  </label>
                  <input id="pour" type="tel" inputMode="tel" value={pour} onChange={(e) => setPour(e.target.value)} placeholder="07 08 09 10 11" />
                </div>
              </div>
            )}
            <div className="recap">
              {preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="recap-thumb" src={preview} alt="" style={{ objectFit: "cover" }} />
              )}
              <div>
                <span className="recap-k">Récapitulatif</span>
                <b>{c.label}</b>
                <span>
                  {road ? `${road}, ` : ""}photo jointe{voice ? ", message vocal" : ""}
                </span>
              </div>
            </div>
            <button className={`btn btn--green btn--block btn--big${sending ? " is-loading" : ""}`} onClick={send} disabled={sending}>
              Envoyer le signalement
            </button>
            {err && (
              <p className="field-error" data-on="" role="alert">
                {err}
              </p>
            )}
            <div className="notice" data-on={offline ? "" : undefined} role="alert">
              <Icon name="i-x" />
              <span>
                <b>Pas de réseau.</b> Votre signalement est gardé sur le téléphone. Il part tout seul dès que le réseau revient, ou réessayez maintenant.
              </span>
            </div>
            <p className="hint">
              <Icon name="i-coin" /> <b>+20 points</b> quand la mairie valide.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
