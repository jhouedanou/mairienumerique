import { STATUSES, type Status } from "@/lib/incidents";

export default function StatusBadge({ status, confirmations }: { status: Status; confirmations?: number }) {
  const s = STATUSES[status];
  const label = status === "confirme" && confirmations ? `Confirmé par ${confirmations} voisins` : s.label;
  return <span className={`badge badge--${s.tone}`}>{label}</span>;
}
