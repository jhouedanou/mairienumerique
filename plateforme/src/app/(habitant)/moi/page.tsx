import type { Metadata } from "next";
import Link from "next/link";
import { Screen } from "@/components/app/Bars";
import { Icon } from "@/components/Sprite";
import { day, OPEN } from "@/lib/incidents";
import { balance, ledger, monthStart, POINTS, quartierBoard } from "@/lib/points";
import { getResident, listRewards, myIncidents, myRedemptions } from "@/lib/queries";
import { getSession } from "@/lib/session";
import QuartierPicker from "./QuartierPicker";

export const metadata: Metadata = { title: "Mes points" };
export const dynamic = "force-dynamic";

const n = (x: number) => x.toLocaleString("fr-FR");
const ordinal = (r: number) => (r === 1 ? <>1<sup>er</sup></> : <>{r}<sup>e</sup></>);

export default async function Moi() {
  const s = await getSession();
  const uid = s?.user.id ?? "";
  const [me, pts, lines, rewards, reports, codes, board] = await Promise.all([
    s ? getResident(uid) : null,
    s ? balance(uid) : 0,
    s ? ledger(uid, 3) : [],
    listRewards(),
    s ? myIncidents(uid) : [],
    s ? myRedemptions(uid) : [],
    quartierBoard(monthStart()),
  ]);
  const next = rewards.find((r) => r.cost > pts);
  const open = reports.filter((r) => OPEN.includes(r.status)).length;
  const rank = me?.quartier ? board.findIndex((b) => b.quartier === me.quartier) + 1 : 0;
  const who = [me?.prenom, me?.quartier].filter(Boolean).join(", ") || "Habitant de Koumassi";
  const validCodes = codes.filter((c) => !c.usedAt && c.expiresAt > new Date());

  return (
    <Screen
      labelledBy="h-moi"
      header={
        <header className="appbar appbar--title">
          <h1 className="screen-title screen-h" id="h-moi" tabIndex={-1}>
            Mes points
          </h1>
          <Link className="icon-btn" href="/moi/reglages" aria-label="Réglages">
            <Icon name="i-globe" />
          </Link>
        </header>
      }
    >
      {s && !me?.quartier && <QuartierPicker />}
      <div className="wallet">
        <div className="wallet-top">
          <span>{who}</span>
          <Icon name="i-coin" />
        </div>
        <p className="wallet-num">
          <b data-points>{n(pts)}</b>
          <span>points</span>
        </p>
        {next && (
          <div className="wallet-goal">
            <div className="bar bar--light" role="progressbar" aria-label={`Vers : ${next.title}`} aria-valuemin={0} aria-valuemax={next.cost} aria-valuenow={pts}>
              <i style={{ width: `${Math.round((Math.max(0, pts) / next.cost) * 100)}%` }}></i>
            </div>
            <span>
              Encore <b>{next.cost - pts} points</b> pour {next.title.charAt(0).toLowerCase() + next.title.slice(1)}
            </span>
          </div>
        )}
        <Link className="btn btn--paper btn--block" href="/moi/recompenses">
          Échanger mes points
        </Link>
      </div>

      {validCodes.length > 0 && (
        <>
          <div className="section-head">
            <h2>Mes codes</h2>
          </div>
          <ul className="codes">
            {validCodes.map((c) => (
              <li key={c.id}>
                <div>
                  <b>{c.title}</b>
                  <span className="small muted"> Valable jusqu’au {day(c.expiresAt)}</span>
                </div>
                <b className="mono">{c.code}</b>
              </li>
            ))}
          </ul>
          <p className="hint">Présentez le code au guichet de la mairie.</p>
        </>
      )}

      <div className="section-head">
        <h2>Mes derniers gestes</h2>
      </div>
      {lines.length ? (
        <ul className="ledger">
          {lines.map((l) => (
            <li key={l.id}>
              <span className={l.delta >= 0 ? "plus" : "minus"}>
                {l.delta >= 0 ? "+" : "−"}
                {Math.abs(l.delta)}
              </span>
              <div>
                <b>{l.label}</b>
                <span>
                  {l.sub ? `${l.sub}, ` : ""}
                  {day(l.createdAt)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">
          Pas encore de points. Un signalement validé : +{POINTS.signalement}. Une confirmation utile : +{POINTS.confirmation}.
        </p>
      )}

      <ul className="menu">
        <li>
          <Link href="/mes-signalements">
            <Icon name="i-camera" />
            Mes signalements{open > 0 && <i>{open} en cours</i>}
            <Icon name="i-chevron" className="chev" />
          </Link>
        </li>
        <li>
          <Link href="/moi/quartiers">
            <Icon name="i-trophy" />
            Quartiers du mois{rank > 0 && <i>{ordinal(rank)}</i>}
            <Icon name="i-chevron" className="chev" />
          </Link>
        </li>
        <li>
          <Link href="/moi/parrainer">
            <Icon name="i-users" />
            Parrainer un voisin<i>+{POINTS.parrainage} pts</i>
            <Icon name="i-chevron" className="chev" />
          </Link>
        </li>
        <li>
          <Link href="/sources">
            <Icon name="i-fav" />
            Mes sources
            <Icon name="i-chevron" className="chev" />
          </Link>
        </li>
        <li>
          <Link href="/integrite">
            <Icon name="i-lock" />
            Signaler un cas de corruption
            <Icon name="i-chevron" className="chev" />
          </Link>
        </li>
      </ul>
    </Screen>
  );
}
