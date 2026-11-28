"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ruleFor } from "../../lib/capstack/purposes";
import { openValuation } from "../../lib/capstack/store";
import type { Desk } from "../../lib/capstack/types";

/* The owner's valuations as file tabs along the top of the desk, the same folder tab as the pricing cards: one tab
   per valuation (what it's for, and the date it's as of), the open one in ink, and a last tab to start a new one.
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

const shortDay = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function ValuationTabs({ file }: { file: Desk }) {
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
    <nav ref={row} aria-label="Your valuations" className="relative -mx-5 mb-8 overflow-x-auto px-5 [scrollbar-width:none] md:-mx-16 md:px-16 print:hidden [&::-webkit-scrollbar]:hidden">
      <div className="flex min-w-max items-end border-b-2 border-ink pl-2">
        {file.valuations.map((v, i) => {
          const on = v.id === file.valuation?.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => openValuation(v.id)}
              aria-current={on ? "true" : undefined}
              className={`relative -mr-3 flex h-12 w-[164px] flex-col items-center justify-center px-6 text-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${on ? "z-10" : "translate-y-1 hover:translate-y-0"}`}
            >
              <TabShape fill={on ? "var(--ink)" : "#d7d9cd"} />
              <span className={`relative text-[13px] font-semibold leading-tight ${on ? "text-cream" : "text-ink"}`}>{labels[i]}</span>
              <span className={`relative text-[11px] leading-tight ${on ? "text-lime" : "text-[#5d6a61]"}`}>as of {shortDay(v.asOf)}</span>
            </button>
          );
        })}
        <Link
          href="/app/new"
          className="relative ml-1 flex h-12 w-[164px] translate-y-1 items-center justify-center px-6 text-[13px] font-medium text-[#3d4a42] no-underline transition-transform hover:translate-y-0 hover:text-ink"
        >
          <TabShape fill="transparent" dashed />
          <span className="relative">+ New valuation</span>
        </Link>
      </div>
    </nav>
  );
}
