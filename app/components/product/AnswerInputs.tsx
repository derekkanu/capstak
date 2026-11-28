"use client";

import { useState } from "react";
import { costsFromParts, differsNotably, FIGURES, figures, type FigureKey } from "../../lib/capstack/engine";
import { grouped, lastSixMonths, naira } from "../../lib/capstack/format";
import type { Question } from "../../lib/capstack/questions";
import type { Doc, DocKind, Numbers, Party } from "../../lib/capstack/types";

/* The answer fields for each kind of question. Big, thumb-friendly, one thing at a time. */

const field =
  "min-h-[60px] w-full rounded-[14px] border border-[#d7d9cd] bg-cream-soft px-5 text-[20px] outline-none transition-colors focus:border-ink";

export function TextAnswer({ q, value, onChange, onEnter }: { q: Question; value: string; onChange: (v: string) => void; onEnter: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <input
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter()}
        placeholder={q.placeholder}
        aria-label={q.prompt}
        className={field}
      />
      {q.picks && (
        <div className="flex flex-wrap gap-2">
          {q.picks.map((p) => (
            <button key={p} type="button" onClick={() => onChange(p)} className={`min-h-10 rounded-full px-4 text-[14px] ${value === p ? "bg-ink text-cream" : "bg-[#ecebe2] hover:bg-[#e0e0d6]"}`}>
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function NumberAnswer({ q, value, onChange, onEnter }: { q: Question; value: number | undefined; onChange: (v: number | undefined) => void; onEnter: () => void }) {
  return (
    <input
      autoFocus
      inputMode="numeric"
      value={value ?? ""}
      onChange={(e) => {
        const d = e.target.value.replace(/\D/g, "");
        onChange(d ? Number(d) : undefined);
      }}
      onKeyDown={(e) => e.key === "Enter" && onEnter()}
      placeholder={q.placeholder}
      aria-label={q.prompt}
      className={`${field} max-w-[220px]`}
    />
  );
}

export function MoneyField({
  value,
  onChange,
  onEnter,
  label,
  placeholder,
  autoFocus,
  small,
}: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  onEnter?: () => void;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  small?: boolean;
}) {
  return (
    <div className={`flex items-center rounded-[14px] border border-[#d7d9cd] bg-cream-soft transition-colors focus-within:border-ink ${small ? "min-h-[52px]" : "min-h-[60px]"}`}>
      <span aria-hidden className={`pl-5 text-[#7a857c] ${small ? "text-[17px]" : "text-[20px]"}`}>
        ₦
      </span>
      <input
        autoFocus={autoFocus}
        inputMode="numeric"
        value={value === undefined ? "" : grouped(value)}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "");
          onChange(d ? Number(d) : undefined);
        }}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        placeholder={placeholder}
        aria-label={label}
        className={`w-full min-w-0 bg-transparent px-2 pr-5 outline-none ${small ? "text-[17px]" : "text-[20px]"}`}
      />
    </div>
  );
}

export function MonthsAnswer({ value, onChange }: { value: (number | undefined)[]; onChange: (v: (number | undefined)[]) => void }) {
  const names = lastSixMonths();
  const filled = value.filter((v) => v !== undefined) as number[];
  const set = (i: number, v: number | undefined) => onChange(value.map((x, k) => (k === i ? v : x)));
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {names.map((n, i) => (
          <label key={n} className="flex items-center gap-3">
            <span className="w-11 shrink-0 text-[15px] text-[#5d6a61]">{n}</span>
            <span className="flex-1">
              <MoneyField small autoFocus={i === 0} value={value[i]} onChange={(v) => set(i, v)} label={`Sales in ${n}`} placeholder="1,400,000" />
            </span>
          </label>
        ))}
      </div>
      {filled.length > 0 && filled.length < 6 && (
        <button
          type="button"
          onClick={() => {
            const fill = filled[filled.length - 1];
            onChange(value.map((x) => x ?? fill));
          }}
          className="self-start text-[14px] text-[#3d4a42] underline"
        >
          Fill the empty months with {naira(filled[filled.length - 1])}
        </button>
      )}
    </div>
  );
}

export function ChoiceAnswer({ q, value, onPick }: { q: Question; value: unknown; onPick: (v: string) => void }) {
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {q.options!.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(o.value)}
            className={`flex min-h-[60px] flex-col items-start justify-center gap-0.5 rounded-[14px] border px-5 py-3 text-left transition-colors ${on ? "border-ink bg-ink text-cream" : "border-[#d7d9cd] bg-cream-soft hover:border-ink"}`}
          >
            <span className="text-[16px] font-medium">{o.label}</span>
            {o.hint && <span className={`text-[13px] ${on ? "text-cream/70" : "text-[#5d6a61]"}`}>{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function MultiAnswer({ q, value, onChange }: { q: Question; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {q.options!.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={`min-h-12 rounded-full border px-5 text-[15px] transition-colors ${on ? "border-ink bg-ink text-cream" : "border-[#d7d9cd] bg-cream-soft hover:border-ink"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const DOC_KINDS: { value: DocKind; label: string; accounts?: boolean }[] = [
  { value: "audited", label: "Audited accounts", accounts: true },
  { value: "management", label: "Management accounts", accounts: true },
  { value: "trial", label: "Trial balance", accounts: true },
  { value: "ledger", label: "General ledger", accounts: true },
  { value: "chart", label: "Chart of accounts", accounts: true },
  { value: "bank", label: "Bank statements" },
  { value: "pos", label: "POS slips" },
  { value: "receipts", label: "Receipts or invoices" },
  { value: "stock", label: "Stock list" },
  { value: "other", label: "Something else" },
];

export function PercentAnswer({ q, value, onChange, onEnter }: { q: Question; value: number | undefined; onChange: (v: number | undefined) => void; onEnter: () => void }) {
  return (
    <div className={`flex max-w-[200px] items-center rounded-[14px] border border-[#d7d9cd] bg-cream-soft transition-colors focus-within:border-ink min-h-[60px]`}>
      <input
        autoFocus
        inputMode="numeric"
        value={value ?? ""}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "");
          onChange(d ? Math.min(100, Number(d)) : undefined);
        }}
        onKeyDown={(e) => e.key === "Enter" && onEnter()}
        placeholder={q.placeholder}
        aria-label={q.prompt}
        className="w-full min-w-0 bg-transparent pl-5 text-[20px] outline-none"
      />
      <span aria-hidden className="pr-5 text-[20px] text-[#7a857c]">
        %
      </span>
    </div>
  );
}

export function DateAnswer({ q, value, onChange, onEnter }: { q: Question; value: string | undefined; onChange: (v: string) => void; onEnter: () => void }) {
  return (
    <input
      autoFocus
      type="date"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && onEnter()}
      aria-label={q.prompt}
      className={`${field} max-w-[260px]`}
    />
  );
}

/** Each owner: name, share and what they put in. Shares should add up to 100%; we say so if they don't. */
export function PartiesAnswer({ value, onChange }: { value: Party[] | undefined; onChange: (v: Party[]) => void }) {
  const rows = value && value.length ? value : [{ name: "", share: 0, putIn: 0 }, { name: "", share: 0, putIn: 0 }];
  const set = (i: number, p: Partial<Party>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...p } : r)));
  const total = rows.reduce((t, r) => t + (r.share || 0), 0);
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1.3fr)_90px] gap-2 rounded-[14px] bg-[#f3f3ed] p-3 sm:grid-cols-[minmax(0,1.3fr)_90px_minmax(0,1fr)_auto]">
          <input
            autoFocus={i === 0}
            value={r.name}
            onChange={(e) => set(i, { name: e.target.value })}
            placeholder={i === 0 ? "Your name" : "Their name"}
            aria-label={`Owner ${i + 1}: name`}
            className="min-h-[52px] rounded-[12px] border border-[#d7d9cd] bg-cream-soft px-4 text-[17px] outline-none focus:border-ink"
          />
          <label className="flex min-h-[52px] items-center rounded-[12px] border border-[#d7d9cd] bg-cream-soft pr-3 focus-within:border-ink">
            <input
              inputMode="numeric"
              value={r.share || ""}
              onChange={(e) => set(i, { share: Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0) })}
              placeholder="50"
              aria-label={`Owner ${i + 1}: share`}
              className="w-full min-w-0 bg-transparent pl-4 text-[17px] outline-none"
            />
            <span aria-hidden className="text-[#7a857c]">
              %
            </span>
          </label>
          <span className="col-span-2 sm:col-span-1">
            <MoneyField small value={r.putIn || undefined} onChange={(v) => set(i, { putIn: v ?? 0 })} label={`Owner ${i + 1}: money put in`} placeholder="Put in" />
          </span>
          {rows.length > 1 && (
            <button type="button" onClick={() => onChange(rows.filter((_, k) => k !== i))} className="justify-self-start text-[13px] text-[#3d4a42] underline sm:self-center">
              Remove
            </button>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => onChange([...rows, { name: "", share: 0, putIn: 0 }])} className="min-h-10 rounded-full bg-[#ecebe2] px-4 text-[14px] hover:bg-[#e0e0d6]">
          + Add an owner
        </button>
        <span className={`text-[14px] ${total === 100 ? "text-[#1a6b33]" : "text-[#5d6a61]"}`}>
          Shares add up to {total}%{total !== 100 && total > 0 ? ", usually 100%" : ""}
        </span>
      </div>
    </div>
  );
}

export type Check = { how: "ours" | "theirs"; ownLeft?: number };

/** Ask, then calculate: Sarah shows the finance figures she worked out from the owner's answers, each by its plain
 *  name, and the owner confirms them or types what they think was left. If theirs and ours are far apart, one plain
 *  question settles which is right. */
export function CheckAnswer({ answers, value, onChange }: { answers: Record<string, unknown>; value: Check | undefined; onChange: (v: Check) => void }) {
  const months = (answers.months as number[]) ?? [];
  const parts = {
    months,
    stockBought: answers.stockBought as number | undefined,
    rent: answers.rent as number | undefined,
    wages: answers.wages as number | undefined,
    otherCosts: answers.otherCosts as number | undefined,
  };
  const costs = costsFromParts(parts);
  const fig = figures({ ...(parts as unknown as Numbers), ...costs, takeHome: answers.takeHome as number | undefined });
  const ours = fig.left;
  const [mode, setMode] = useState<"look" | "type" | "which">(value?.how === "theirs" ? "type" : "look");
  const [typed, setTyped] = useState<number | undefined>(value?.ownLeft);
  const [open, setOpen] = useState<FigureKey | null>(null);

  const row = (key: FigureKey, total = false) => {
    const v = fig[key];
    if (v === null) return null;
    const d = FIGURES[key];
    const share = fig.sales && (key === "grossProfit" || key === "left") ? (key === "grossProfit" ? fig.grossMargin : fig.netMargin) : null;
    return (
      <li key={key} className={`flex flex-col gap-1 py-3 ${total ? "border-t-2 border-ink" : "border-t border-[#e3e4dc]"}`}>
        <span className="flex items-baseline justify-between gap-4">
          <span className={`text-[15px] ${total ? "font-medium" : ""}`}>{d.label}</span>
          <span className={`shrink-0 text-[17px] ${total ? "font-medium" : ""} ${v < 0 ? "text-[#a33a12]" : ""}`}>{naira(v)}</span>
        </span>
        {share !== null && <span className="text-[13px] text-[#5d6a61]">₦{Math.round(share * 100)} of every ₦100 that came in</span>}
        {total && (
          <button type="button" onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key} className="self-start text-[13px] text-[#3d4a42] underline">
            What&rsquo;s this?
          </button>
        )}
        {open === key && (
          <span className="max-w-[52ch] text-[13px] leading-[1.5] text-[#3d4a42]">
            {d.what}
            {d.term ? ` Accountants call it ${d.term}.` : ""}
          </span>
        )}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <ul className="m-0 list-none rounded-[16px] bg-[#f3f3ed] px-5 py-2">
        {row("sales")}
        {row("costOfSales")}
        {row("grossProfit", true)}
        {row("running")}
        {row("left", true)}
        {row("takeHome")}
        {row("afterPay", true)}
      </ul>

      {mode === "look" && (
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onChange({ how: "ours" })}
            aria-pressed={value?.how === "ours"}
            className={`min-h-12 rounded-full px-5 text-[15px] ${value?.how === "ours" ? "bg-ink text-cream" : "border border-[#d7d9cd] bg-cream-soft hover:border-ink"}`}
          >
            That looks right
          </button>
          <button type="button" onClick={() => setMode("type")} className="min-h-12 rounded-full border border-[#d7d9cd] bg-cream-soft px-5 text-[15px] hover:border-ink">
            Not quite
          </button>
        </div>
      )}

      {mode === "type" && (
        <div className="flex flex-col gap-3">
          <span className="text-[15px] text-[#3d4a42]">What do you think was left for you last month, before you paid yourself?</span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="min-w-[220px] flex-1">
              <MoneyField autoFocus value={typed} onChange={setTyped} label="What was left for you last month" placeholder={grouped(Math.max(0, ours))} />
            </span>
            <button
              type="button"
              disabled={typed === undefined}
              onClick={() => {
                if (typed === undefined) return;
                // far apart: ask which is right; close: the owner's own figure stands
                if (differsNotably(ours, typed)) setMode("which");
                else onChange({ how: "theirs", ownLeft: typed });
              }}
              className="min-h-12 rounded-full bg-ink px-5 text-[15px] font-medium text-cream disabled:opacity-30"
            >
              Use this
            </button>
          </div>
          {value?.how === "theirs" && value.ownLeft === typed && <span className="text-[13px] text-[#1a6b33]">Close to ours, so we&rsquo;ll use yours.</span>}
          <button type="button" onClick={() => setMode("look")} className="self-start text-[13px] text-[#3d4a42] underline">
            Back to our figures
          </button>
        </div>
      )}

      {mode === "which" && typed !== undefined && (
        <div className="flex flex-col gap-3 rounded-[16px] border border-[#d7d9cd] p-4">
          <span className="text-[16px] leading-[1.5]">
            Your answers add up to {naira(ours)} left. You think it was {naira(typed)}. Which is closer to what really happened?
          </span>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                onChange({ how: "ours" });
                setMode("look");
              }}
              className="flex min-h-[60px] flex-col items-start justify-center gap-0.5 rounded-[14px] border border-[#d7d9cd] bg-cream-soft px-4 py-3 text-left hover:border-ink"
            >
              <span className="text-[15px] font-medium">{naira(ours)}: go with the sums</span>
              <span className="text-[13px] text-[#5d6a61]">My costs above are right</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ how: "theirs", ownLeft: typed })}
              aria-pressed={value?.how === "theirs"}
              className={`flex min-h-[60px] flex-col items-start justify-center gap-0.5 rounded-[14px] border px-4 py-3 text-left ${value?.how === "theirs" ? "border-ink bg-ink text-cream" : "border-[#d7d9cd] bg-cream-soft hover:border-ink"}`}
            >
              <span className="text-[15px] font-medium">{naira(typed)}: mine</span>
              <span className={`text-[13px] ${value?.how === "theirs" ? "text-cream/70" : "text-[#5d6a61]"}`}>
                {typed < ours ? "There's a cost I didn't list" : "Some of last month's costs were one-offs"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Adds files to the owner's documents. Only the name and size are kept for now (see Documents page). */
export function UploadAnswer({ docs, onAdd, onRemove, kind: initialKind = "audited" }: { docs: Doc[]; onAdd: (d: Doc[]) => void; onRemove: (id: string) => void; kind?: DocKind }) {
  const [kind, setKind] = useState<DocKind>(initialKind);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What kind of document">
        {DOC_KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            role="radio"
            aria-checked={kind === k.value}
            onClick={() => setKind(k.value)}
            className={`min-h-10 rounded-full px-4 text-[14px] ${kind === k.value ? "bg-ink text-cream" : "bg-[#ecebe2] hover:bg-[#e0e0d6]"}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <label className="flex min-h-[140px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border-[1.5px] border-dashed border-sage bg-[#f3f3ed] px-6 text-center hover:bg-[#ecebe2]">
        <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
        </svg>
        <span className="text-[16px] font-medium">Choose files or take a photo</span>
        <span className="text-[13px] text-[#5d6a61]">PDF, spreadsheets or photos. Only you can see them until you choose to share.</span>
        <input
          type="file"
          multiple
          accept="application/pdf,image/*,.xls,.xlsx,.csv"
          className="sr-only"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            const now = new Date().toISOString();
            onAdd(files.map((f, i) => ({ id: `${Date.now()}-${i}`, kind, name: f.name, size: f.size, addedAt: now })));
            e.target.value = "";
          }}
        />
      </label>
      {docs.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f3f3ed] px-4 py-3 text-[14px]">
              <span className="min-w-0 truncate">
                <span className="text-[#5d6a61]">{DOC_KINDS.find((k) => k.value === d.kind)?.label}{d.drafted ? " (drafted)" : ""} · </span>
                {d.name}
              </span>
              <button type="button" onClick={() => onRemove(d.id)} className="shrink-0 text-[13px] text-[#3d4a42] underline">
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
