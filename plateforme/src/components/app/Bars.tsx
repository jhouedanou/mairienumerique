import Link from "next/link";
import { Icon } from "@/components/Sprite";
import { unreadCount } from "@/lib/notify";
import { balance } from "@/lib/points";
import { getSession } from "@/lib/session";
import BackButton from "./BackButton";

/* The prototype's three header shapes: appbar (logo), appbar--title (big title), topbar (back + title). */

export async function PointsPill({ link = true }: { link?: boolean }) {
  const s = await getSession();
  const n = s ? await balance(s.user.id) : 0;
  const inner = (
    <>
      <span className="sr-only">Mes points :</span>
      <Icon name="i-coin" />
      <b data-points>{n}</b>
      <span>pts</span>
    </>
  );
  return link ? (
    <Link className="points-pill" href="/moi">
      {inner}
    </Link>
  ) : (
    <span className="points-pill">{inner}</span>
  );
}

export async function AppBar() {
  const s = await getSession();
  const unread = s ? await unreadCount(s.user.id) : 0;
  return (
    <header className="appbar">
      <Link className="logo" href="/" aria-label="C’est pas dohi, accueil">
        <span className="logo-a" aria-hidden="true">c’est pas</span>
        <span className="logo-b" aria-hidden="true">dohi</span>
      </Link>
      <PointsPill />
      <Link className="icon-btn" href="/sources" aria-label={unread ? `Messages de mes sources, ${unread} nouveau${unread > 1 ? "x" : ""}` : "Messages de mes sources"}>
        <Icon name="i-bell" />
        {unread > 0 && <i className="badge-dot"></i>}
      </Link>
    </header>
  );
}

export function TitleBar({ children, id, right }: { children: React.ReactNode; id: string; right?: React.ReactNode }) {
  return (
    <header className="appbar appbar--title">
      <h1 className="screen-title screen-h" id={id} tabIndex={-1}>
        {children}
      </h1>
      {right ?? <PointsPill />}
    </header>
  );
}

export function TopBar({
  title,
  id,
  heading = false,
  tone,
  back = "/",
  right,
}: {
  title: string;
  id?: string;
  /** true: the title is the screen's h1; false: the h1 is in the body (as in the prototype). */
  heading?: boolean;
  tone?: "orange" | "ink";
  back?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className={`topbar${tone ? ` topbar--${tone}` : ""}`}>
      <BackButton fallback={back} />
      {heading ? (
        <h1 className="topbar-title screen-h" id={id} tabIndex={-1}>
          {title}
        </h1>
      ) : (
        <p className="topbar-title">{title}</p>
      )}
      {right ?? <span className="icon-btn" aria-hidden="true"></span>}
    </header>
  );
}

/** One screen: its header and its scrolling body. */
export function Screen({ header, children, className, labelledBy, flush }: { header: React.ReactNode; children: React.ReactNode; className?: string; labelledBy?: string; flush?: boolean }) {
  return (
    <section className={`screen is-active${className ? ` ${className}` : ""}`} aria-labelledby={labelledBy}>
      {header}
      <div className={`body${flush ? " body--flush" : ""}`}>{children}</div>
    </section>
  );
}
