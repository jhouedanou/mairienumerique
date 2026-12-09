import type { Metadata } from "next";
import { PointsPill, Screen, TopBar } from "@/components/app/Bars";
import { balance } from "@/lib/points";
import { listRewards, myRedemptions } from "@/lib/queries";
import { getSession } from "@/lib/session";
import Rewards from "./Rewards";

export const metadata: Metadata = { title: "Récompenses" };
export const dynamic = "force-dynamic";

export default async function Recompenses() {
  const s = await getSession();
  const [rewards, pts, mine] = await Promise.all([listRewards(), s ? balance(s.user.id) : 0, s ? myRedemptions(s.user.id) : []]);
  const live = new Set(mine.filter((m) => !m.usedAt && m.expiresAt > new Date()).map((m) => m.rewardId));
  return (
    <Screen labelledBy="h-recompenses" header={<TopBar title="Récompenses" heading id="h-recompenses" back="/moi" right={<PointsPill link={false} />} />}>
      <p className="lead">Vos gestes utiles valent quelque chose. Choisissez.</p>
      <Rewards points={pts} rewards={rewards.map((r) => ({ id: r.id, cost: r.cost, title: r.title, sub: r.sub, icon: r.icon, tone: r.tone, done: live.has(r.id) }))} />
      <p className="hint">Un cadenas veut dire : pas encore assez de points.</p>
    </Screen>
  );
}
