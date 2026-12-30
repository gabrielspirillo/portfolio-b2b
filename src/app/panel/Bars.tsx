"use client";

import { useState } from "react";

export type Bar = { label: string; short: string; visits: number; contacts: number };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/* Column chart with one value per slot; hover, tap or focus reads each one. */
export function Bars({ data, title }: { data: Bar[]; title: string }) {
  const [on, setOn] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.visits));
  const step = Math.ceil(data.length / 7);
  const cur = on === null ? null : data[on];

  return (
    <div role="group" aria-label={title}>
      <p className="h-5 text-[13px] text-white/60" aria-live="polite">
        {cur ? (
          <><span className="font-medium text-white">{cur.label}</span>: {plural(cur.visits, "visita", "visitas")}, {plural(cur.contacts, "contacto", "contactos")}</>
        ) : (
          `Máximo: ${plural(Math.max(0, ...data.map((d) => d.visits)), "visita", "visitas")}`
        )}
      </p>
      <div className="mt-3 flex h-40 items-stretch border-b border-white/15" onPointerLeave={() => setOn(null)}>
        {data.map((d, i) => (
          <button
            key={d.label}
            type="button"
            aria-label={`${d.label}: ${plural(d.visits, "visita", "visitas")}, ${plural(d.contacts, "contacto", "contactos")}`}
            onPointerEnter={() => setOn(i)}
            onFocus={() => setOn(i)}
            onBlur={() => setOn(null)}
            onClick={() => setOn(i)}
            className="flex-1 min-w-0 flex items-end justify-center px-px outline-none"
          >
            <span
              className={`block w-full max-w-6 rounded-t transition-colors ${on === i ? "bg-ember-300" : "bg-ember-500"}`}
              style={{ height: d.visits ? `max(3px, ${(d.visits / max) * 100}%)` : 0 }}
            />
          </button>
        ))}
      </div>
      <div className="mt-2 flex text-[11px] text-white/50" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 min-w-0 flex justify-center">
            <span className="whitespace-nowrap">{i % step === 0 ? d.short : ""}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
