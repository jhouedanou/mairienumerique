"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { alsoHeard } from "@/app/actions/rumeurs";
import { useApp } from "@/components/app/AppProvider";

/** "J’ai entendu ça aussi": raises the question at the town hall, and the resident gets the answer. */
export default function AlsoHeard({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useApp();
  const [pending, start] = useTransition();
  return (
    <button
      className={`btn btn--outline btn--block${pending ? " is-loading" : ""}`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await alsoHeard(id);
          if (r && "error" in r && r.error) return toast(r.error);
          toast("Noté. Vous serez prévenu dès que la mairie répond.");
          router.refresh();
        })
      }
    >
      J’ai entendu ça aussi, prévenez-moi
    </button>
  );
}
