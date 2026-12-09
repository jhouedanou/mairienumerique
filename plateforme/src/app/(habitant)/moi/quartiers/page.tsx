import type { Metadata } from "next";
import { Screen, TopBar } from "@/components/app/Bars";
import { Icon } from "@/components/Sprite";
import { QUARTIER_NAMES } from "@/lib/koumassi";
import { monthStart, quartierBoard } from "@/lib/points";
import { getResident } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Quartiers du mois" };
export const dynamic = "force-dynamic";

const month = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "Africa/Abidjan" });

export default async function Quartiers() {
  const s = await getSession();
  const [rows, me] = await Promise.all([quartierBoard(monthStart()), s ? getResident(s.user.id) : null]);
  // Every quartier appears, even with no points yet this month.
  const scores = new Map(rows.map((r) => [r.quartier!, r.points]));
  const board = QUARTIER_NAMES.map((q) => ({ q, p: scores.get(q) ?? 0 })).sort((a, b) => b.p - a.p);
  const top = board[0]?.p || 1;
  const first = board[0]?.p ? board[0].q : null;
  return (
    <Screen labelledBy="h-quartiers" header={<TopBar title="Quartiers du mois" back="/moi" />}>
      <div className="champion">
        <Icon name="i-trophy" />
        <h1 className="h-lg screen-h" id="h-quartiers" tabIndex={-1}>
          {first ? `${first} est premier.` : "Le mois commence."}
        </h1>
        <p>Classement de {month.format(new Date())}. Le maire récompense le quartier le plus actif et le plus propre.</p>
      </div>
      <ol className="board">
        {board.map((b, i) => (
          <li key={b.q} className={b.q === me?.quartier ? "is-me" : undefined}>
            <span className="rank">{i + 1}</span>
            <div className="board-main">
              <b>{b.q}</b>
              {b.q === me?.quartier && <em>votre quartier</em>}
              <div className="hbar">
                <i style={{ ["--w" as string]: Math.round((b.p / top) * 100) }}></i>
              </div>
            </div>
            <span className="mono">{b.p.toLocaleString("fr-FR")}</span>
          </li>
        ))}
      </ol>
      <p className="hint">Points de tous les habitants du quartier, ce mois-ci.</p>
    </Screen>
  );
}
