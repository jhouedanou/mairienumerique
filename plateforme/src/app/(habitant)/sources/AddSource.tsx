"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toggleFollow } from "@/app/actions/profil";
import { Sheet, useApp } from "@/components/app/AppProvider";
import { Icon } from "@/components/Sprite";

type S = { slug: string; name: string; sub: string; icon: string; followed: boolean; byDefault: boolean };

/** "Ajouter une source": follow (or stop following) a school, the health centre, the market. */
export default function AddSource({ sources }: { sources: S[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const { toast } = useApp();
  const router = useRouter();
  return (
    <>
      <button className="btn btn--outline btn--block" onClick={() => setOpen(true)}>
        <Icon name="i-plus" /> Ajouter une source
      </button>
      <Sheet id="sources" open={open} onClose={() => setOpen(false)} title="Ajouter une source" sub="Choisissez un service ou un lieu à suivre.">
        <ul className="menu menu--sources">
          {sources.map((s) => (
            <li key={s.slug}>
              <button
                disabled={pending || s.byDefault}
                aria-pressed={s.followed}
                onClick={() =>
                  start(async () => {
                    const r = await toggleFollow(s.slug);
                    if ("error" in r) return toast(r.error!);
                    toast(r.following ? `Vous suivez : ${s.name}.` : `Vous ne suivez plus : ${s.name}.`);
                    router.refresh();
                  })
                }
              >
                <span className="source-ico source-ico--lg">
                  <Icon name={s.icon} />
                </span>
                <span className="m-main">
                  <b>{s.name}</b>
                  <span>{s.sub}</span>
                </span>
                <i>{s.byDefault ? "Toujours suivie" : s.followed ? "Suivie" : "Suivre"}</i>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
