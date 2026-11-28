"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import AppHeader from "../../components/product/AppHeader";
import { DOC_KINDS, UploadAnswer } from "../../components/product/AnswerInputs";
import { SarahAvatar, Tick } from "../../components/product/Bits";
import ValuationTabs from "../../components/product/ValuationTabs";
import { accountsOnFile, DOC_NAMES, figures, isAccounts, missingDocs, monthly } from "../../lib/capstack/engine";
import { lastSixMonths, naira } from "../../lib/capstack/format";
import { ALL_ACCOUNTS, ruleFor } from "../../lib/capstack/purposes";
import { audience } from "../../lib/capstack/sarah";
import { updateFile, useOwnerFile } from "../../lib/capstack/store";
import type { Desk, DocKind } from "../../lib/capstack/types";

/* Everything the owner has added, and what this valuation needs. The five accounting documents an advisor asks for
   come first; which are required depends on what the valuation is for. Owners without an accountant can have
   Capstack draft simple management accounts from their answers, check them, and add them (they count for less than
   an accountant's). Documents never change the value on their own: they make us surer of it. Only names and sizes
   are kept for now; storing the files themselves comes with real accounts. Documents belong to the business, so
   every valuation uses them. */

const WHY: Record<DocKind, string> = {
  audited: "Your yearly accounts, checked and signed by an outside accountant. The strongest proof there is.",
  management: "Your accountant's monthly or quarterly figures: sales, costs and what's left. Shows how the business is doing now.",
  trial: "A list of every account's balance on one date. Shows the books add up.",
  ledger: "Every money-in and money-out entry, account by account. The full trail behind the figures.",
  chart: "The list of accounts your books are kept in. Helps whoever checks the ledger find their way.",
  bank: "Back up the sales you told us about.",
  pos: "Show card and transfer sales day by day.",
  receipts: "Back up your costs and who you buy from.",
  stock: "Backs up what your stock is worth.",
  other: "Licences, leases, contracts: anything a buyer would ask to see.",
};

function Documents() {
  const { file } = useOwnerFile();
  const kind = (useSearchParams().get("kind") as DocKind | null) ?? "audited";
  if (!file) return null;
  const who = audience(file.purpose);
  const rule = ruleFor(file.purpose);
  const missing = missingDocs(file);
  const have = accountsOnFile(file.docs);

  const line = !rule.required.length
    ? "This valuation doesn't need documents: it's a rough range. Any accounts you add still make it surer."
    : missing.length
      ? `For ${who}, this valuation needs ${missing.map((k) => DOC_NAMES[k].label.toLowerCase()).join(", ")}. Your accountant will have them.`
      : `Everything this valuation needs is in. Bank statements, POS slips or receipts would make us surer still.`;

  return (
    <>
      <div className="bg-[#ecebe2] px-5 pb-12 md:px-16">
        <AppHeader file={file} />
        <ValuationTabs file={file} />
        <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-8">
          <div className="flex flex-[1_1_420px] flex-col gap-4">
            <h1 className="display m-0 text-[clamp(36px,4vw,56px)] font-normal leading-[1.04]">Documents</h1>
            <p className="m-0 max-w-[46ch] text-[17px] leading-[1.55] text-[#3d4a42]">
              They back up your answers, so we&rsquo;re surer of your value and {who} can check it. Every valuation uses them. Only you can see them until you choose to share.
            </p>
          </div>
          <div className="flex max-w-[460px] flex-[1_1_340px] items-start gap-3">
            <SarahAvatar />
            <p className="m-0 text-[16px] leading-[1.5]">{line}</p>
          </div>
        </div>
      </div>

      <section aria-labelledby="needs-title" className="px-5 pt-12 md:px-16">
        <h2 id="needs-title" className="m-0 mb-1 text-[24px] font-normal tracking-[-0.02em]">
          Your accounts
        </h2>
        <p className="m-0 mb-4 text-[14px] text-[#5d6a61]">What this valuation ({rule.short.toLowerCase()}) needs, and what&rsquo;s in.</p>
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 p-0">
          {ALL_ACCOUNTS.map((k) => {
            const needed = rule.required.includes(k);
            const on = have[k];
            return (
              <li key={k} className={`flex flex-col gap-2 rounded-[16px] p-5 ${on ? "bg-[#f3f3ed]" : needed ? "border border-ink" : "border border-dashed border-[#d7d9cd]"}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[16px] font-medium">{DOC_NAMES[k].label}</span>
                  {on && <Tick className="h-4 w-4 text-seal" />}
                </span>
                <span className="text-[13px] leading-[1.45] text-[#5d6a61]">{WHY[k]}</span>
                <span className="mt-auto pt-1 text-[13px]">
                  {on === "real" ? "In your file" : on === "drafted" ? "Drafted from your answers" : needed ? "Needed for this valuation" : "Helps, not needed"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <Draft file={file} needed={rule.required.includes("management") || !rule.required.length} />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-x-14 gap-y-10 px-5 pb-16 pt-12 md:px-16">
        <section aria-labelledby="add-title" className="flex flex-col gap-4">
          <h2 id="add-title" className="m-0 text-[24px] font-normal tracking-[-0.02em]">
            Add documents
          </h2>
          <UploadAnswer kind={kind} docs={[]} onAdd={(d) => updateFile((f) => ({ ...f, docs: [...f.docs, ...d] }))} onRemove={() => {}} />
        </section>

        <section aria-labelledby="have-title" className="flex flex-col gap-2">
          <h2 id="have-title" className="m-0 mb-2 text-[24px] font-normal tracking-[-0.02em]">
            In your file
          </h2>
          {file.docs.length === 0 && <p className="m-0 border-t border-[#e3e4dc] py-4 text-[14px] text-[#5d6a61]">Nothing yet.</p>}
          {DOC_KINDS.map((k) => {
            const docs = file.docs.filter((d) => d.kind === k.value);
            if (!docs.length) return null;
            return (
              <div key={k.value} className="flex flex-col gap-2 border-t border-[#e3e4dc] py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[16px] font-medium">{k.label}</span>
                  <span className="text-[13px] text-[#5d6a61]">{docs.length} added</span>
                </div>
                {!isAccounts(k.value) && <span className="text-[14px] text-[#5d6a61]">{WHY[k.value]}</span>}
                <ul className="m-0 mt-1 flex list-none flex-col gap-1.5 p-0">
                  {docs.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 text-[14px]">
                      <span className="min-w-0 truncate">{d.name}</span>
                      <button
                        type="button"
                        onClick={() => updateFile((f) => ({ ...f, docs: f.docs.filter((x) => x.id !== d.id) }))}
                        className="shrink-0 text-[13px] text-[#3d4a42] underline"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <p className="m-0 mt-3 text-[12px] text-[#7a857c]">Test build: only each file&rsquo;s name and size are saved, on this device.</p>
        </section>
      </div>
    </>
  );
}

/** "No accountant?": simple management accounts drafted from the owner's answers, for them to check and add. */
function Draft({ file, needed }: { file: Desk; needed: boolean }) {
  const [open, setOpen] = useState(false);
  const has = accountsOnFile(file.docs).management;
  if (has === "real" || !needed) return null;
  const n = file.numbers;
  const names = lastSixMonths();

  return (
    <section aria-labelledby="draft-title" className="px-5 pt-10 md:px-16">
      <div className="flex max-w-[860px] flex-col gap-4 rounded-[20px] bg-[#f3f3ed] p-6 md:p-8">
        <div className="flex items-start gap-3">
          <SarahAvatar />
          <div className="flex flex-col gap-1.5">
            <h2 id="draft-title" className="m-0 text-[22px] font-normal tracking-[-0.02em]">
              {has === "drafted" ? "Your drafted management accounts are in" : "No accountant? I can draft your management accounts"}
            </h2>
            <p className="m-0 max-w-[60ch] text-[15px] leading-[1.55] text-[#3d4a42]">
              {has === "drafted"
                ? "They count, but for less than an accountant's: swap them for your accountant's when you can. Update your numbers and draft them again any time."
                : "From what you've told me: your sales, costs and what's left, month by month, and what the business owns and owes. You check them; they count as a document, for less than an accountant's."}
            </p>
          </div>
        </div>
        {!n ? (
          <p className="m-0 text-[14px] text-[#5d6a61]">Add your sales and costs first, and I&rsquo;ll draft them from those.</p>
        ) : !open ? (
          <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 self-start items-center rounded-full bg-ink px-5 text-[14px] font-medium text-cream">
            {has === "drafted" ? "Draft them again" : "Draft them for me"}
          </button>
        ) : (
          <DraftedAccounts
            file={file}
            names={names}
            onConfirm={() => {
              const now = new Date().toISOString();
              const name = `Management accounts, ${names[0]}–${names[5]} (drafted by Capstack, checked by you)`;
              updateFile((f) => ({
                ...f,
                docs: [...f.docs.filter((d) => !(d.kind === "management" && d.drafted)), { id: `draft-${Date.now()}`, kind: "management", name, size: 0, addedAt: now, drafted: true }],
              }));
              setOpen(false);
            }}
          />
        )}
      </div>
    </section>
  );
}

function DraftedAccounts({ file, names, onConfirm }: { file: Desk; names: string[]; onConfirm: () => void }) {
  const n = file.numbers!;
  const { sales, costs, left } = monthly(n);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const fig = figures(n);
  const cell = "px-2 py-1.5 text-right tabular-nums";
  return (
    <div className="flex flex-col gap-4 rounded-[14px] bg-white p-5">
      <p className="m-0 text-[14px] font-medium">
        {file.basics?.businessName ?? "Your business"}: simple management accounts, {names[0]} to {names[5]}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-[13px]">
          <thead>
            <tr className="text-[#5d6a61]">
              <th className="py-1.5 text-left font-normal" />
              {names.map((m) => (
                <th key={m} className={`${cell} font-normal`}>
                  {m}
                </th>
              ))}
              <th className={`${cell} font-medium text-ink`}>Six months</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["What came in", sales],
                ["What went out", costs],
                ["What's left for you", left],
              ] as const
            ).map(([label, xs], r) => (
              <tr key={label} className={r === 2 ? "border-t-2 border-ink font-medium" : "border-t border-[#e3e4dc]"}>
                <td className="py-1.5 pr-2">{label}</td>
                {xs.map((x, i) => (
                  <td key={i} className={cell}>
                    {naira(x)}
                  </td>
                ))}
                <td className={`${cell} font-medium`}>{naira(sum([...xs]))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-6 gap-y-2 text-[13px]">
        {fig.costOfSales !== null && (
          <div className="flex justify-between gap-3 border-t border-[#e3e4dc] pt-2">
            <dt>Last month: what you paid for what you sold</dt>
            <dd className="m-0">{naira(fig.costOfSales)}</dd>
          </div>
        )}
        {fig.grossProfit !== null && (
          <div className="flex justify-between gap-3 border-t border-[#e3e4dc] pt-2">
            <dt>Last month: left after paying for what you sold</dt>
            <dd className="m-0">{naira(fig.grossProfit)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t border-[#e3e4dc] pt-2">
          <dt>Owns: equipment, stock, cash</dt>
          <dd className="m-0">{naira(n.equipment + n.stock + n.cash)}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-[#e3e4dc] pt-2">
          <dt>Owes</dt>
          <dd className="m-0">{naira(n.owed)}</dd>
        </div>
      </dl>
      <p className="m-0 text-[12px] leading-[1.5] text-[#7a857c]">
        Each month&rsquo;s costs are worked out from last month&rsquo;s: rent and wages stay the same, the rest moves with sales. Not prepared or checked by an accountant.
      </p>
      <button type="button" onClick={onConfirm} className="inline-flex min-h-11 self-start items-center rounded-full bg-[#1a6b33] px-5 text-[14px] font-medium text-white hover:bg-[#145529]">
        These are right: add them to my file
      </button>
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense>
      <Documents />
    </Suspense>
  );
}

