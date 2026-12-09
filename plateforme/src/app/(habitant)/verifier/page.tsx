import type { Metadata } from "next";
import Link from "next/link";
import { Screen, TitleBar } from "@/components/app/Bars";
import { Icon } from "@/components/Sprite";
import { VERDICTS, type Verdict } from "@/lib/alertes";
import { ago, took } from "@/lib/incidents";
import { listRumeurs } from "@/lib/queries";
import { AskBar, AskButton, AskSheet } from "./Ask";

export const metadata: Metadata = { title: "Vrai ou dohi ?" };
export const dynamic = "force-dynamic";

const FILTERS: { key: string; label: string; status?: Verdict[] }[] = [
  { key: "all", label: "Tout" },
  { key: "dohi", label: "Dohi", status: ["dohi"] },
  { key: "vrai", label: "Vrai", status: ["vrai"] },
  { key: "encours", label: "En vérification", status: ["a_verifier"] },
];

const n = (x: number) => x.toLocaleString("fr-FR");
const short = (t: string) => (t.length > 90 ? t.slice(0, t.lastIndexOf(" ", 90)) + "…" : t);

export default async function Verifier({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = "all" } = await searchParams;
  const filter = FILTERS.find((x) => x.key === f) ?? FILTERS[0];
  const rows = await listRumeurs(filter.status);

  return (
    <Screen
      labelledBy="h-verifier"
      header={
        <TitleBar id="h-verifier">
          Vrai ou <s>dohi</s> ?
        </TitleBar>
      }
    >
      <p className="lead">Une rumeur circule ? La mairie vérifie et répond, preuves à l’appui.</p>
      <AskBar />
      <div className="chips" role="group" aria-label="Filtrer les réponses">
        {FILTERS.map((x) => (
          <Link key={x.key} className="chip-f" href={x.key === "all" ? "/verifier" : `/verifier?f=${x.key}`} aria-pressed={x.key === filter.key} scroll={false}>
            {x.label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="state state--empty is-on">
          <Icon name="i-shield" />
          <b>Aucune réponse ici pour l’instant.</b>
          <p>Vous avez entendu quelque chose ? Demandez à la mairie, elle vérifie et répond.</p>
          <AskButton>Demander une vérification</AskButton>
        </div>
      ) : (
        <ul className="rumors">
          {rows.map((r) => {
            const v = VERDICTS[r.status];
            const wait = r.status === "a_verifier";
            return (
              <li key={r.id}>
                <Link className="rumor" href={`/verifier/${r.id}`}>
                  <span className={`stamp ${v.stamp} stamp--sm`}>
                    <span className="sr-only">{wait ? "Statut : " : "Verdict : "}</span>
                    {v.label}
                  </span>
                  <q>{r.question}</q>
                  <p>{wait ? "La mairie vérifie. Réponse promise sous 24 h." : short(r.answer ?? "")}</p>
                  <span className="rumor-meta">
                    <Icon name="i-clock" /> {wait ? `Reçue ${ago(r.createdAt)}` : `Répondu en ${took((r.answeredAt ?? r.createdAt).getTime() - r.createdAt.getTime())}`}
                    {wait ? (
                      <>
                        <Icon name="i-users" /> {n(r.demandes)} demande{r.demandes > 1 ? "s" : ""}
                      </>
                    ) : (
                      <>
                        <Icon name="i-eye" /> {n(r.vues)} vue{r.vues > 1 ? "s" : ""}
                      </>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <AskSheet />
    </Screen>
  );
}
