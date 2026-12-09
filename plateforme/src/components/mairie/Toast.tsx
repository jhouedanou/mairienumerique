"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Icon } from "@/components/Sprite";

const Ctx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

/** The mock-up's toast: a green tick and one sentence, 3 s. */
export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState("");
  const [on, setOn] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    setOn(true);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setOn(false), 3000);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className={`toast${on ? " is-on" : ""}`} role="status" aria-live="polite">
        <Icon name="i-check" />
        <span>{msg}</span>
      </div>
    </Ctx.Provider>
  );
}
