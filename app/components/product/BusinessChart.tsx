"use client";

import { useState } from "react";
import { monthly } from "../../lib/capstack/engine";
import { lastSixMonths, naira } from "../../lib/capstack/format";
import type { Numbers } from "../../lib/capstack/types";

/* Six months of sales (solid) against costs (striped). The figures above it are a switch bar: the first is the
   sales and costs chart itself (so it's always one click away), the others turn the chart to that figure (what's left
   each month, what the business owns, what it owns against what it owes). The scale sits on the right, so the bars, the figures and the line
   under them all start on the same left edge. The legend is drawn here because it changes with the view. */

type View = "sales" | "left" | "own" | "owe";

const GREEN = "#1a6b33";
const OWED = "#a33a12";

/** a round ceiling for the scale: 1, 2 or 5 × a power of ten */
function roundUp(top: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(top, 1))));
  return [1, 2, 5, 10].map((k) => k * p).find((v) => v >= top) ?? top;
}

function Legend({ view }: { view: View }) {
  const items: [string, string][] =
    view === "sales"
      ? [
          ["Sales", "bg-ink"],
          ["Costs", "border border-[#9aa39b]"],
        ]
      : view === "left"
        ? [["Left for you", "bg-[#1a6b33]"]]
        : view === "own"
          ? [
              ["Equipment", "bg-ink"],
              ["Stock", "bg-[#5d6a61]"],
              ["Cash", "bg-[#1a6b33]"],
            ]
          : [
              ["Owns", "bg-ink"],
              ["Owes", "bg-[#a33a12]"],
            ];
  return (
    <div className="flex flex-wrap gap-3.5 text-[12px] text-[#5d6a61]">
      {items.map(([name, dot]) => (
        <span key={name} className="flex items-center gap-1.5">
          <span aria-hidden className={`h-2 w-2 rounded-full ${dot}`} />
          {name}
        </span>
      ))}
    </div>
  );
}

/** one wide bar: how the own and owe views draw an amount */
function Bar({
  label,
  value,
  of,
  color,
}: {
  label: string;
  value: number;
  of: number;
  color: string;
}) {
  const width = of > 0 ? Math.max(value > 0 ? 2 : 0, (value / of) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-[#3d4a42]">{label}</span>
        <span>{naira(value)}</span>
      </div>
      <div className="h-3 rounded-full bg-[#dcdcd2]">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${width}%`, background: color }}
        />
      </div>
    </div>
  );
}

export default function BusinessChart({ numbers }: { numbers: Numbers }) {
  const [view, setView] = useState<View>("sales");
  const { sales, costs, left } = monthly(numbers);
  const names = lastSixMonths();
  const avgLeft = left.reduce((a, b) => a + b, 0) / left.length;
  const own = numbers.equipment + numbers.stock + numbers.cash;
  const owed = numbers.owed;
  const monthlyView = view === "sales" || view === "left";
  const ceiling = roundUp(
    view === "left" ? Math.max(...left, 1) : Math.max(...sales, ...costs, 1),
  );
  const pct = (v: number) =>
    `${Math.max(1.5, (Math.max(0, v) / ceiling) * 100)}%`;

  const label =
    view === "sales"
      ? `Sales and costs for ${names[0]} to ${names[5]}: ${sales.map((s, i) => `${names[i]} sales ${naira(s)}, costs ${naira(costs[i])}`).join("; ")}`
      : view === "left"
        ? `What was left for you each month: ${left.map((l, i) => `${names[i]} ${naira(l)}`).join("; ")}`
        : view === "own"
          ? `What the business owns: equipment ${naira(numbers.equipment)}, stock ${naira(numbers.stock)}, cash ${naira(numbers.cash)}`
          : `The business owns ${naira(own)} and owes ${naira(owed)}`;

  const avgSales = sales.reduce((a, b) => a + b, 0) / sales.length;
  const figures: { key: View; name: string; value: number }[] = [
    { key: "sales", name: "Sales, a month", value: avgSales },
    { key: "left", name: "Left for you, a month", value: avgLeft },
    { key: "own", name: "What you own", value: own },
    { key: "owe", name: "What you owe", value: owed },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* the switch bar: one equal cell per view, filling the chart's width; the selected one is a raised card */}
      <div
        role="group"
        aria-label="What the chart shows"
        className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#dfded4] p-1 md:grid-cols-4"
      >
        {figures.map((f) => {
          const on = view === f.key;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={on}
              onClick={() => setView(f.key)}
              className={`flex flex-col gap-0.5 rounded-[10px] px-3.5 py-2.5 text-left transition-[background-color,box-shadow] duration-200 ${on ? "bg-cream-soft shadow-[0_1px_3px_rgba(15,27,20,0.12)]" : "hover:bg-cream-soft/50"}`}
            >
              <span
                className={`text-[12px] ${on ? "text-ink" : "text-[#5d6a61]"}`}
              >
                {f.name}
              </span>
              <span
                className={`text-[18px] ${on && f.key === "left" ? "text-[#1a6b33]" : on ? "text-ink" : "text-[#3d4a42]"}`}
              >
                {naira(f.value)}
              </span>
            </button>
          );
        })}
      </div>
      <Legend view={view} />
      <div role="img" aria-label={label} className="flex h-[214px] gap-3.5">
        {monthlyView ? (
          <>
            <div className="flex flex-1 flex-col gap-2.5">
              <div className="grid h-[190px] grid-cols-6 items-end border-b border-[#c9ccc0]">
                {sales.map((s, i) =>
                  view === "sales" ? (
                    <div
                      key={i}
                      className="flex h-full items-end justify-center gap-1"
                    >
                      <div
                        className="w-4 rounded-t-[4px] bg-[repeating-linear-gradient(135deg,#c9ccc0_0_4px,transparent_4px_8px)]"
                        style={{ height: pct(costs[i]) }}
                      />
                      <div
                        className={`w-4 rounded-t-[4px] ${i === 5 ? "bg-seal" : "bg-ink"}`}
                        style={{ height: pct(s) }}
                      />
                    </div>
                  ) : (
                    <div
                      key={i}
                      className="flex h-full flex-col items-center justify-end gap-1"
                    >
                      <span className="text-[11px] text-[#3d4a42]">
                        {naira(left[i])}
                      </span>
                      <div
                        className="w-7 rounded-t-[4px]"
                        style={{
                          height: pct(left[i]),
                          background: left[i] < 0 ? OWED : GREEN,
                        }}
                      />
                    </div>
                  ),
                )}
              </div>
              <div
                aria-hidden
                className="grid grid-cols-6 text-center text-[12px] text-[#5d6a61]"
              >
                {names.map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </div>
            </div>
            <div
              aria-hidden
              className="flex h-[190px] w-12 flex-col justify-between text-right text-[11px] text-[#7a857c]"
            >
              <span>{naira(ceiling)}</span>
              <span>{naira(ceiling / 2)}</span>
              <span>0</span>
            </div>
          </>
        ) : view === "own" ? (
          <div className="flex flex-1 flex-col justify-center gap-5">
            <Bar
              label="Equipment, vehicles and fittings"
              value={numbers.equipment}
              of={own}
              color="var(--ink)"
            />
            <Bar label="Stock" value={numbers.stock} of={own} color="#5d6a61" />
            <Bar
              label="Cash in the business"
              value={numbers.cash}
              of={own}
              color={GREEN}
            />
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center gap-5">
            <Bar
              label="What the business owns"
              value={own}
              of={Math.max(own, owed)}
              color="var(--ink)"
            />
            <Bar
              label="What it owes"
              value={owed}
              of={Math.max(own, owed)}
              color={OWED}
            />
            <p className="m-0 text-[13px] text-[#3d4a42]">
              {own >= owed
                ? `It owns ${naira(own - owed)} more than it owes.`
                : `It owes ${naira(owed - own)} more than it owns.`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
