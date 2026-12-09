"use client";

import { useTransition } from "react";
import { classRumeur } from "@/app/actions/mairie";
import { useToast } from "@/components/mairie/Toast";

export default function ClassButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <button type="button" className="btn btn--line btn--sm" disabled={pending} onClick={() => start(async () => (await classRumeur(id), toast("Question classée. Elle n’apparaît plus.")))}>
      Classer
    </button>
  );
}
