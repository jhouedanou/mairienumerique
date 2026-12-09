"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { markWhatsappSent, publishMessage, type PublishResult } from "@/app/actions/mairie";
import IncidentMap from "@/components/MapLoader";
import { useToast } from "@/components/mairie/Toast";
import { Icon } from "@/components/Sprite";
import { KINDS, LANGS, type Kind } from "@/lib/alertes";
import { mmss, useRecorder } from "@/lib/use-recorder";

type Rumeur = { id: string; question: string; demandes: number };
type Track = { key: number; blob: Blob; url: string; lang: string; seconds: number; name: string };
type Errs = Partial<Record<"t" | "m" | "z" | "c" | "v" | "a", string>>;

const hm = () => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan" }).format(new Date());

export default function Compose({
  quartiers,
  residents,
  rumeurs,
  initialRumeur,
  center,
}: {
  quartiers: string[];
  residents: { total: number; byQuartier: Record<string, number>; none: number };
  rumeurs: Rumeur[];
  initialRumeur: string | null;
  center: [number, number];
}) {
  const toast = useToast();
  const router = useRouter();
  const [kind, setKind] = useState<Kind>(initialRumeur ? "rumeur" : "alerte");
  const [rumeurId, setRumeurId] = useState(initialRumeur ?? rumeurs[0]?.id ?? "");
  const [verdict, setVerdict] = useState<"" | "vrai" | "dohi">("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [all, setAll] = useState(false);
  const [zones, setZones] = useState<string[]>([]);
  const [chans, setChans] = useState({ app: true, wa: true, voc: true });
  const [tracks, setTracks] = useState<Track[]>([]);
  const [recLang, setRecLang] = useState("dioula");
  const rec = useRecorder(180);
  const [place, setPlace] = useState<[number, number] | null>(null);
  const [radius, setRadius] = useState(150);
  const [stop, setStop] = useState("");
  const [detour, setDetour] = useState("");
  const [proofs, setProofs] = useState<{ key: number; file: File; label: string; sub: string }[]>([]);
  const [errs, setErrs] = useState<Errs>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Extract<PublishResult, { ok: true }> & { at: string } | null>(null);
  const [waSent, setWaSent] = useState(false);
  const [status, setStatus] = useState("");
  const keys = useRef(0);
  const k = KINDS[kind];
  const r = rumeurs.find((x) => x.id === rumeurId);

  useEffect(() => {
    if (rec.error) toast(rec.error);
  }, [rec.error, toast]);
  // A new draft starts clean once something changes after publishing.
  function edit<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v);
      if (done) {
        setDone(null);
        setWaSent(false);
      }
    };
  }

  const reached = useMemo(() => {
    if (all) return residents.total;
    return zones.reduce((n, q) => n + (residents.byQuartier[q] ?? 0), 0) + (zones.length ? residents.none : 0);
  }, [all, zones, residents]);
  const nChans = Object.values(chans).filter(Boolean).length;
  const zText = all ? "Toute la commune" : zones.length ? `${zones.length} quartier${zones.length > 1 ? "s" : ""}` : "Aucun quartier";
  const cText = nChans ? `${nChans} ${nChans > 1 ? "canaux" : "canal"}` : "aucun canal";

  async function addTrack(blob: Blob, seconds: number, name: string) {
    setTracks((t) => [...t, { key: ++keys.current, blob, url: URL.createObjectURL(blob), lang: recLang, seconds, name }]);
    // Next recording: the next language not recorded yet.
    const used = new Set([...tracks.map((t) => t.lang), recLang]);
    const next = Object.keys(LANGS).find((l) => !used.has(l));
    if (next) setRecLang(next);
  }

  async function toggleRec() {
    if (rec.on) {
      const out = await rec.stop();
      if (out) await addTrack(out.blob, out.seconds, `Enregistrement ${LANGS[recLang]}`);
    } else await rec.start();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData();
    f.set("kind", kind);
    f.set("title", title);
    f.set("message", message);
    f.set("all", all ? "1" : "0");
    zones.forEach((z) => f.append("quartiers", z));
    (Object.keys(chans) as (keyof typeof chans)[]).filter((c) => chans[c]).forEach((c) => f.append("channels", c));
    if (kind === "rumeur") {
      f.set("rumeurId", rumeurId);
      if (verdict) f.set("verdict", verdict);
      proofs.forEach((p, i) => {
        f.set(`proof_${i}`, p.file);
        f.set(`proofLabel_${i}`, p.label);
        f.set(`proofSub_${i}`, p.sub);
      });
    }
    if (kind === "alerte" && place) {
      f.set("lat", String(place[0]));
      f.set("lng", String(place[1]));
      f.set("radius", String(radius));
      if (stop) f.set("todoStop", stop);
      if (detour) f.set("todoDetour", detour);
    }
    if (chans.voc)
      tracks.forEach((t, i) => {
        const ext = t.blob.type.includes("mp4") ? "m4a" : t.blob.type.includes("ogg") ? "ogg" : t.blob.type.includes("mpeg") ? "mp3" : "webm";
        f.set(`audio_${i}`, new File([t.blob], `vocal-${t.lang}.${ext}`, { type: t.blob.type }));
        f.set(`lang_${i}`, t.lang);
        f.set(`sec_${i}`, String(t.seconds));
      });
    setBusy(true);
    setError(null);
    setStatus("Publication en cours.");
    try {
      const res = await publishMessage(f);
      if (!res.ok) {
        setErrs(res.errors);
        setError(res.error ?? null);
        const n = Object.keys(res.errors).length;
        setStatus(n ? `Pas encore publié : ${n} point${n > 1 ? "s" : ""} à compléter.` : "Pas encore publié.");
        const first = (["t", "m", "z", "c", "v", "a"] as const).find((x) => res.errors[x]);
        if (first) document.getElementById(`fld-${first}`)?.focus();
        return;
      }
      setErrs({});
      setDone({ ...res, at: hm() });
      setWaSent(false);
      const n = res.channels.length;
      toast(`Publié sur ${n} ${n > 1 ? "canaux" : "canal"}. Les habitants le voient maintenant.`);
      setStatus(res.wa ? "Publié. Reste à coller le message sur la chaîne WhatsApp." : "Publié.");
      router.refresh();
    } catch {
      setError("La publication n’a pas abouti : le serveur ne répond pas. Rien n’est perdu, réessayez.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setTitle("");
    setMessage("");
    setZones([]);
    setAll(false);
    setTracks([]);
    setProofs([]);
    setVerdict("");
    setPlace(null);
    setStop("");
    setDetour("");
    setDone(null);
    setErrs({});
  }

  const sentStatus = (on: boolean, extra?: string) => (done && on ? extra ?? `Envoyé, ${done.at}` : "Aperçu");
  const langs = tracks.map((t) => LANGS[t.lang] ?? t.lang);

  return (
    <div className="compose">
      <form className="card" onSubmit={submit} noValidate aria-labelledby="compose-h">
        <h2 className="sr-only" id="compose-h">
          Nouveau message
        </h2>
        <fieldset className="seg">
          <legend className="sr-only">Type de message</legend>
          {(Object.keys(KINDS) as Kind[]).map((x) => (
            <label key={x}>
              <input type="radio" name="kind" value={x} checked={kind === x} onChange={() => edit(setKind)(x)} />
              <span>{KINDS[x].label}</span>
            </label>
          ))}
        </fieldset>

        {kind === "rumeur" &&
          (rumeurs.length ? (
            <>
              <div className="f">
                <label htmlFor="rum">La rumeur</label>
                <select id="rum" value={rumeurId} onChange={(e) => edit(setRumeurId)(e.target.value)}>
                  {rumeurs.map((x) => (
                    <option key={x.id} value={x.id}>
                      « {x.question} » ({x.demandes} demande{x.demandes > 1 ? "s" : ""})
                    </option>
                  ))}
                </select>
              </div>
              {r && (
                <p className="hint">
                  <b>
                    {r.demandes} habitant{r.demandes > 1 ? "s attendent" : " attend"} cette réponse.
                  </b>{" "}
                  Écrivez le verdict en premier, puis la preuve et où la voir.
                </p>
              )}
              <fieldset className="f">
                <legend>Verdict</legend>
                <div className="verdicts" id="fld-v" tabIndex={-1} aria-describedby="err-v">
                  <label>
                    <input type="radio" name="verdict" checked={verdict === "vrai"} onChange={() => edit(setVerdict)("vrai")} />
                    <span className="v-vrai">Vrai</span>
                  </label>
                  <label>
                    <input type="radio" name="verdict" checked={verdict === "dohi"} onChange={() => edit(setVerdict)("dohi")} />
                    <span className="v-dohi">Dohi</span>
                  </label>
                </div>
                <p className="field-error" id="err-v">
                  {errs.v}
                </p>
              </fieldset>
            </>
          ) : (
            <p className="hint">Aucune rumeur en attente. Les questions des habitants arrivent dans « Répondre à une rumeur ».</p>
          ))}

        <div className="f">
          <label htmlFor="fld-t">
            Titre <span className="count">{title.length}/60</span>
          </label>
          <input id="fld-t" maxLength={60} value={title} onChange={(e) => edit(setTitle)(e.target.value)} placeholder="Ce qui se passe, en quelques mots" aria-invalid={errs.t && !title ? true : undefined} aria-describedby="err-t" autoComplete="off" />
          <p className="field-error" id="err-t">
            {!title ? errs.t : ""}
          </p>
        </div>
        <div className="f">
          <label htmlFor="fld-m">
            Message <span className="count">{message.length}/160</span>
          </label>
          <textarea id="fld-m" rows={3} maxLength={160} value={message} onChange={(e) => edit(setMessage)(e.target.value)} placeholder={k.placeholder} aria-invalid={errs.m && !message ? true : undefined} aria-describedby="err-m" />
          <p className="field-error" id="err-m">
            {!message ? errs.m : ""}
          </p>
        </div>

        <fieldset className="f">
          <legend>Quartiers concernés</legend>
          <div className={`zones${errs.z && !all && !zones.length ? " is-invalid" : ""}`} aria-describedby="err-z">
            <button
              type="button"
              id="fld-z"
              className="zone"
              aria-pressed={all}
              onClick={() => {
                edit(setAll)(!all);
                setZones([]);
              }}
            >
              <Icon name="i-check" />
              Toute la commune
            </button>
            {quartiers.map((q) => (
              <button
                type="button"
                key={q}
                className="zone"
                aria-pressed={zones.includes(q)}
                onClick={() => {
                  setAll(false);
                  edit(setZones)(zones.includes(q) ? zones.filter((x) => x !== q) : [...zones, q]);
                }}
              >
                <Icon name="i-check" />
                {q}
              </button>
            ))}
          </div>
          <p className="field-error" id="err-z">
            {!all && !zones.length ? errs.z : ""}
          </p>
        </fieldset>

        {kind === "alerte" && (
          <details className="f">
            <summary className="link">Placer la zone sur la carte, et dire quoi faire (facultatif)</summary>
            <p className="meta">Touchez la carte au centre de la zone. Les habitants la voient en orange.</p>
            <IncidentMap mode="pick" center={center} value={place} onPick={edit(setPlace)} label="Carte : touchez pour placer le centre de la zone" />
            <div className="proof-row">
              <div className="f">
                <label htmlFor="rad">Rayon de la zone</label>
                <select id="rad" value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                  {[80, 150, 300, 600].map((x) => (
                    <option key={x} value={x}>
                      {x} m
                    </option>
                  ))}
                </select>
              </div>
              <div className="f">
                <label htmlFor="stop">Route fermée</label>
                <input id="stop" value={stop} onChange={(e) => setStop(e.target.value)} maxLength={80} placeholder="Entre le carrefour et la pharmacie" />
              </div>
            </div>
            <div className="f">
              <label htmlFor="detour">Déviation</label>
              <input id="detour" value={detour} onChange={(e) => setDetour(e.target.value)} maxLength={80} placeholder="Passez par l’avenue des Métiers" />
            </div>
          </details>
        )}

        <fieldset className="f">
          <legend>Canaux</legend>
          <div className={`chans${errs.c && !nChans ? " is-invalid" : ""}`} aria-describedby="err-c">
            {(
              [
                ["app", "i-phone", "Application", "Notification et écran d’accueil"],
                ["wa", "i-chat", "WhatsApp", "Chaîne officielle de la mairie"],
                ["voc", "i-speaker", "Message vocal", "Vos enregistrements, dans la langue choisie"],
              ] as const
            ).map(([c, icon, b, s], i) => (
              <button key={c} id={i === 0 ? "fld-c" : undefined} type="button" className="chan" role="switch" aria-checked={chans[c]} onClick={() => edit(setChans)({ ...chans, [c]: !chans[c] })}>
                <span className="chan-ico">
                  <Icon name={icon} />
                </span>
                <span>
                  <b>{b}</b>
                  <span>{s}</span>
                </span>
                <span className="sw" aria-hidden="true"></span>
              </button>
            ))}
          </div>
          <p className="field-error" id="err-c">
            {!nChans ? errs.c : ""}
          </p>
        </fieldset>

        {chans.voc && (
          <fieldset className="f">
            <legend>
              Messages vocaux <span className="sub">Un par langue. Dites la langue de chaque enregistrement.</span>
            </legend>
            {tracks.length > 0 && (
              <ul className="tracks">
                {tracks.map((t) => (
                  <li key={t.key} className="track">
                    <select aria-label="Langue de cet enregistrement" value={t.lang} onChange={(e) => edit(setTracks)(tracks.map((x) => (x.key === t.key ? { ...x, lang: e.target.value } : x)))}>
                      {Object.entries(LANGS).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <audio controls src={t.url} preload="metadata" />
                    <span className="mono small">{mmss(t.seconds)}</span>
                    <button type="button" className="btn btn--line btn--sm" onClick={() => edit(setTracks)(tracks.filter((x) => x.key !== t.key))} aria-label={`Retirer l’enregistrement en ${LANGS[t.lang] ?? t.lang}`}>
                      Retirer
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="rec" id="fld-a" tabIndex={-1}>
              <label className="sr-only" htmlFor="rec-lang">
                Langue du prochain enregistrement
              </label>
              <select id="rec-lang" value={recLang} onChange={(e) => setRecLang(e.target.value)} style={{ width: "auto" }}>
                {Object.entries(LANGS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <button type="button" className={`btn btn--ink btn--sm${rec.on ? " is-rec" : ""}`} onClick={toggleRec} aria-pressed={rec.on}>
                <Icon name={rec.on ? "i-stop" : "i-mic"} /> {rec.on ? "Arrêter" : `Enregistrer en ${(LANGS[recLang] ?? recLang).toLowerCase()}`}
              </button>
              {rec.on && <span className="rec-time">● {mmss(rec.seconds)}</span>}
              <label className="btn btn--line btn--sm">
                Déposer un fichier audio
                <input
                  type="file"
                  accept="audio/*"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (file.size > 4 * 1024 * 1024) return toast("Fichier trop lourd : 4 Mo au plus (environ 4 minutes).");
                    const secs = await new Promise<number>((ok) => {
                      const a = new Audio(URL.createObjectURL(file));
                      a.onloadedmetadata = () => ok(Math.round(a.duration) || 0);
                      a.onerror = () => ok(0);
                    });
                    addTrack(file, secs, file.name);
                  }}
                />
              </label>
            </div>
            <p className="field-error" id="err-a">
              {!tracks.length ? errs.a : ""}
            </p>
          </fieldset>
        )}

        {kind === "rumeur" && rumeurs.length > 0 && (
          <fieldset className="f">
            <legend>
              Preuves <span className="sub">PDF ou photo : l’arrêté, l’affiche, le communiqué.</span>
            </legend>
            {proofs.map((p) => (
              <div key={p.key} className="proof-row">
                <div className="f" style={{ marginTop: 0 }}>
                  <label htmlFor={`pl-${p.key}`}>Titre ({p.file.name})</label>
                  <input id={`pl-${p.key}`} value={p.label} maxLength={140} onChange={(e) => setProofs(proofs.map((x) => (x.key === p.key ? { ...x, label: e.target.value } : x)))} placeholder="Arrêté municipal n° 2026-114" />
                </div>
                <div className="f" style={{ marginTop: 0 }}>
                  <label htmlFor={`ps-${p.key}`}>Sous-titre</label>
                  <input id={`ps-${p.key}`} value={p.sub} maxLength={140} onChange={(e) => setProofs(proofs.map((x) => (x.key === p.key ? { ...x, sub: e.target.value } : x)))} placeholder="PDF signé par le maire" />
                </div>
              </div>
            ))}
            {proofs.length < 4 && (
              <label className="btn btn--line btn--sm" style={{ justifySelf: "start" }}>
                <Icon name="i-plus" /> Ajouter une preuve
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) setProofs([...proofs, { key: ++keys.current, file, label: "", sub: file.type === "application/pdf" ? "PDF" : "Photo" }]);
                  }}
                />
              </label>
            )}
          </fieldset>
        )}

        <div className="publish">
          <button type="submit" className="btn btn--orange" disabled={busy || (kind === "rumeur" && !rumeurs.length)}>
            <Icon name="i-send" />
            <span>{busy ? "Publication…" : k.button}</span>
          </button>
          <p className="reach">
            <b>
              {zText}, {cText}.
            </b>{" "}
            {chans.app && (all || zones.length) ? `${reached} habitant${reached > 1 ? "s" : ""} inscrit${reached > 1 ? "s" : ""} dans l’application. ` : ""}
            Chaque habitant inscrit le reçoit sur les canaux qu’il utilise.
          </p>
        </div>
        {error && (
          <div className="notice publish-notice" role="alert">
            <Icon name="i-alert" />
            <span>{error}</span>
          </div>
        )}
        {done && (
          <div className="row-actions">
            <a className="btn btn--line btn--sm" href={done.href} target="_blank" rel="noopener">
              Voir ce que voient les habitants <Icon name="i-external" />
            </a>
            <button type="button" className="btn btn--line btn--sm" onClick={reset}>
              Nouveau message
            </button>
          </div>
        )}
        <p className="sr-only" role="status">
          {status}
        </p>
      </form>

      <section className="previews" aria-labelledby="pv-h">
        <h2 className="previews-h" id="pv-h">
          Ce que reçoivent les habitants
        </h2>
        <article className={`pv${chans.app ? "" : " is-off"}${done && chans.app ? " is-sent" : ""}`} aria-label="Aperçu application">
          <div className="pv-h">
            <Icon name="i-phone" />
            Application<span className="pv-st">{chans.app ? sentStatus(true) : "Coupé"}</span>
          </div>
          <div className="pv-body">
            <div className="notif">
              <span className="notif-ico" aria-hidden="true">
                <Icon name={kind === "alerte" ? "i-alert" : "i-shield"} />
              </span>
              <div>
                <b>{title || "Le titre"}</b>
                <p>{message || "Le message, en 160 caractères au plus."}</p>
              </div>
            </div>
          </div>
        </article>
        <article className={`pv${chans.wa ? "" : " is-off"}${done && chans.wa && waSent ? " is-sent" : ""}`} aria-label="Aperçu WhatsApp">
          <div className="pv-h">
            <Icon name="i-chat" />
            WhatsApp<span className="pv-st">{!chans.wa ? "Coupé" : done ? (waSent ? `Envoyé, ${hm()}` : "À coller sur la chaîne") : "Aperçu"}</span>
          </div>
          <div className="pv-body">
            <p className="bubble bubble--wa">
              <b>
                {k.prefix} : {title || "Le titre"}
              </b>
              {message || "Le message."}
              <br />
              Vérifié par la mairie. Zéro Dohi.
              <small>{done?.at ?? hm()}</small>
            </p>
            {done?.wa && !waSent && (
              <div className="row-actions">
                <a className="btn btn--green btn--sm" href={done.wa} target="_blank" rel="noopener">
                  <Icon name="i-chat" /> Ouvrir WhatsApp
                </a>
                <button
                  type="button"
                  className="btn btn--line btn--sm"
                  onClick={async () => {
                    if (kind !== "rumeur") await markWhatsappSent(done.id);
                    setWaSent(true);
                    toast("Tous les canaux sont publiés.");
                  }}
                >
                  C’est envoyé
                </button>
              </div>
            )}
          </div>
        </article>
        <article className={`pv${chans.voc ? "" : " is-off"}${done && chans.voc ? " is-sent" : ""}`} aria-label="Aperçu message vocal">
          <div className="pv-h">
            <Icon name="i-speaker" />
            {langs.length ? `Vocal en ${langs.join(", ").toLowerCase()}` : "Message vocal"}
            <span className="pv-st">{chans.voc ? sentStatus(tracks.length > 0) : "Coupé"}</span>
          </div>
          <div className="pv-body">
            <div className="voice">
              <span className="voice-ico" aria-hidden="true">
                <Icon name="i-speaker" />
              </span>
              <span className="voice-wave" aria-hidden="true">
                {Array.from({ length: 28 }, (_, i) => (
                  <i key={i}></i>
                ))}
              </span>
              <span className="mono">{tracks.length ? mmss(tracks[0].seconds) : "0:00"}</span>
            </div>
            {!tracks.length && <p className="meta">Enregistrez le message : les habitants l’écoutent dans leur langue.</p>}
          </div>
        </article>
      </section>
    </div>
  );
}
