import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { Screen, TopBar } from "@/components/app/Bars";
import { ListenButton } from "@/components/app/Listen";
import { ShareButton } from "@/components/app/Share";
import { Icon } from "@/components/Sprite";
import { db, schema } from "@/db";
import { VERDICTS } from "@/lib/alertes";
import { dayAt } from "@/lib/incidents";
import { audiosFor, getResident, getRumeur, hasAsked, rumeurProofs } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { siteUrl } from "@/lib/whatsapp";
import AlsoHeard from "./AlsoHeard";

type Props = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f-]{36}$/i;
const n = (x: number) => x.toLocaleString("fr-FR");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const r = UUID.test(id) ? await getRumeur(id) : null;
  return { title: r ? `« ${r.question} »` : "Vrai ou dohi" };
}

export default async function RumeurPage({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const r = await getRumeur(id);
  const s = await getSession();
  if (!r || (r.status === "rejete" && s?.user.id !== r.askedBy)) notFound();

  const answered = r.status === "vrai" || r.status === "dohi";
  const [proofs, tracks, asked, me] = await Promise.all([rumeurProofs(id), audiosFor("rumeur", id), s ? hasAsked(id, s.user.id) : false, s ? getResident(s.user.id) : null]);
  let vues = r.vues;
  if (answered) {
    await db.update(schema.rumeur).set({ vues: sql`${schema.rumeur.vues} + 1` }).where(eq(schema.rumeur.id, id));
    vues += 1;
  }
  const v = VERDICTS[r.status];
  const share = `« ${r.question} » La mairie a vérifié : ${v.label.toUpperCase()}. ${r.answer ?? ""}`;
  const url = `${siteUrl()}/verifier/${r.id}`;

  return (
    <Screen
      labelledBy="h-rumeur"
      header={<TopBar title="Réponse de la mairie" heading id="h-rumeur" back="/verifier" right={<ShareButton text={share} url={url} voiceUrl={tracks[0]?.url} label="Partager la réponse" />} />}
    >
      <div className="claim">
        <p className="claim-lead">On dit que…</p>
        <blockquote className="claim-quote">« {r.question} »</blockquote>
        <span className={`stamp ${v.stamp} stamp--xl is-hit`}>
          <span className="sr-only">{answered ? "Verdict : " : "Statut : "}</span>
          {v.label}
        </span>
      </div>

      <div className={`answer${answered ? "" : " answer--wait"}`}>
        <p className="label label--green">
          <Icon name="i-shield" /> {answered ? "La réponse de la mairie" : r.status === "rejete" ? "Question classée" : "En cours de vérification"}
        </p>
        <p className="answer-text">
          {answered
            ? r.answer
            : r.status === "rejete"
              ? "La mairie a classé cette question : elle ne relève pas de la commune, ou la réponse existe déjà."
              : "La mairie vérifie. Elle publie sa réponse et ses preuves sous 24 h."}
        </p>
        <p className="answer-by mono">
          {answered && r.answeredAt ? `${r.answeredByLabel ?? "Service communication"}, ${dayAt(r.answeredAt)}` : `Demande reçue le ${dayAt(r.createdAt)}`}
        </p>
      </div>

      <h2 className="h-sm">Les preuves</h2>
      {proofs.length > 0 ? (
        <ul className="proofs">
          {proofs.map((p) => (
            <li key={p.id}>
              <a href={p.url} target="_blank" rel="noopener" className="proof-a">
                <span className="proof-ico">
                  <Icon name={p.kind === "image" ? "i-image" : "i-doc"} />
                </span>
                <div>
                  <b>{p.label}</b>
                  <span>{p.subtitle ?? (p.kind === "document" ? "PDF" : p.kind === "image" ? "Photo" : "Lien")}</span>
                </div>
                <Icon name="i-chevron" className="chev" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="state is-on">
          <Icon name="i-doc" />
          <b>Pas encore de preuve publiée.</b>
          <p>La mairie publie sa réponse avec ses preuves. Vous êtes prévenu dès qu’elle arrive.</p>
        </div>
      )}

      {answered && (
        <div className="row-2">
          {tracks.length > 0 ? (
            <ListenButton tracks={tracks} pref={me?.langue} what="Réponse de la mairie" className="btn btn--ink" label="Écouter" />
          ) : (
            <button className="btn btn--ink" disabled title="Pas encore de message vocal">
              <Icon name="i-speaker" /> Écouter
            </button>
          )}
          <ShareButton text={share} url={url} voiceUrl={tracks[0]?.url} variant="half" />
        </div>
      )}

      {answered ? (
        <p className="hint">
          <b>
            {n(vues)} habitant{vues > 1 ? "s" : ""}
          </b>{" "}
          ont vu cette réponse. Le gbairai s’arrête ici.
        </p>
      ) : r.status === "a_verifier" ? (
        <>
          <p className="hint">
            <b>
              {n(r.demandes)} habitant{r.demandes > 1 ? "s" : ""}
            </b>{" "}
            {r.demandes > 1 ? "attendent" : "attend"} cette réponse. {asked ? "Vous serez prévenu." : ""}
          </p>
          {!asked && <AlsoHeard id={r.id} />}
        </>
      ) : null}
    </Screen>
  );
}
