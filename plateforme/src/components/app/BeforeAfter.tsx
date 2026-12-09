"use client";

import { useState } from "react";

/** Before/after slider (prototype .ba): drag to compare the resident's photo and the agent's. */
export default function BeforeAfter({ before, after, beforeLabel, afterLabel }: { before: string; after: string; beforeLabel: string; afterLabel: string }) {
  const [p, setP] = useState(52);
  return (
    <div className="ba" style={{ ["--p" as string]: `${p}%` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ba-img" src={after} alt="" style={{ objectFit: "cover" }} />
      <div className="ba-before">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ba-img" src={before} alt="" style={{ objectFit: "cover" }} />
      </div>
      <span className="ba-l">{beforeLabel}</span>
      <span className="ba-r">{afterLabel}</span>
      <span className="ba-handle">
        <i></i>
      </span>
      <input type="range" min="0" max="100" value={p} onChange={(e) => setP(Number(e.target.value))} aria-label="Comparer la photo avant et après" />
    </div>
  );
}
