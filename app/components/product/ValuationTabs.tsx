"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ruleFor } from "../../lib/capstack/purposes";
import { openValuation, removeValuation } from "../../lib/capstack/store";
import type { Desk } from "../../lib/capstack/types";

/* The owner's valuations as file tabs along the top of the desk, the same folder tab as the pricing cards: one tab
   per valuation, named by what it's for, the open one in ink, and a last tab to start a new one. Dates stay out of
   the tabs: each page shows the open valuation's "as of" date beside its heading.
   The business facts underneath are shared, so switching only changes what the valuation is for. */

/** a folder tab: rounded shoulders on top, the foot running on below the edge */
function TabShape({ fill, dashed }: { fill: string; dashed?: boolean }) {
  return (
    <svg viewBox="0 0 150 44" preserveAspectRatio="none" className="absolute inset-0 block h-full w-full" aria-hidden>
      <path
        d="M0 44 L15 7 Q18 0 27 0 H123 Q132 0 135 7 L150 44"
        fill={fill}
        stroke={dashed ? "#9aa39b" : "none"}
        strokeDasharray={dashed ? "4 4" : undefined}
        strokeWidth={dashed ? 1.2 : 0}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** `flush`: the page below starts right at the tabs (the report), instead of after a gap */
export default function ValuationTabs({ file, flush = false }: { file: Desk; flush?: boolean }) {
  const row = useRef<HTMLElement>(null);
  const openId = file.valuation?.id;
  // on a phone the row scrolls sideways: keep the open tab in view
  useEffect(() => {
    const nav = row.current;
    const tab = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && tab) nav.scrollLeft = Math.max(0, tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2);
  }, [openId]);
  if (!file.valuations.length) return null;
  // two valuations for the same reason are told apart by number
  const seen: Record<string, number> = {};
  const labels = file.valuations.map((v) => {
    seen[v.purpose] = (seen[v.purpose] ?? 0) + 1;
    const twins = file.valuations.filter((x) => x.purpose === v.purpose).length > 1;
    return `${ruleFor(v.purpose).short}${twins ? ` ${seen[v.purpose]}` : ""}`;
  });

  return (
    <nav ref={row} aria-label="Your valuations" className={`relative -mx-5 ${flush ? "" : "mb-8"} overflow-x-auto px-5 [scrollbar-width:none] md:-mx-16 md:px-16 print:hidden [&::-webkit-scrollbar]:hidden`}>
      {/* the line runs only where there's no tab (a short lead-in, then on after the last one), so it never crosses a
          tab: the open tab and the ones behind it all stand on it cleanly */}
      <div className="flex min-w-max items-end">
        <span aria-hidden className="w-2 shrink-0 border-b border-ink/35" />
        {file.valuations.map((v, i) => {
          const on = v.id === file.valuation?.id;
          return (
            <div
              key={v.id}
              className={`relative -mr-3 w-[164px] transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${on ? "z-10 h-10" : "z-[2] h-9 hover:h-10"}`}
            >
              <button
                type="button"
                onClick={() => openValuation(v.id)}
                aria-current={on ? "true" : undefined}
                className="relative flex h-full w-full items-center justify-center px-7 text-center"
              >
                <TabShape fill={on ? "var(--ink)" : "#d7d9cd"} />
                <span className={`relative text-[13px] font-semibold leading-tight ${on ? "text-cream" : "text-ink"}`}>{labels[i]}</span>
              </button>
              {/* the open valuation can be removed from its own tab (never the last one): its own answers go, the
                  business facts and documents stay */}
              {on && file.valuations.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove the ${labels[i]} valuation`}
                  onClick={() => {
                    if (window.confirm(`Remove the "${labels[i]}" valuation? Its own answers go; your business facts and documents stay.`)) removeValuation(v.id);
                  }}
                  className="absolute top-1/2 right-6 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[15px] leading-none text-cream/55 hover:bg-cream/10 hover:text-cream"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        <Link
          href="/app/new"
          // behind the tabs, so its dashed edge tucks under the last one instead of drawing across it
          className="relative z-[1] ml-1 flex h-9 w-[164px] items-center justify-center px-6 text-[13px] font-medium text-[#3d4a42] no-underline transition-[height] duration-300 hover:h-10 hover:text-ink"
        >
          <TabShape fill="transparent" dashed />
          <span className="relative">+ New valuation</span>
        </Link>
        <span aria-hidden className="min-w-4 flex-1 border-b border-ink/35" />
      </div>
    </nav>
  );
}
