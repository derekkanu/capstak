"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import AppHeader from "../../components/product/AppHeader";
import { missingDocs, valuate } from "../../lib/capstack/engine";
import { nairaRange } from "../../lib/capstack/format";
import { longDate, ruleFor } from "../../lib/capstack/purposes";
import { chapters } from "../../lib/capstack/sarah";
import { deskOf, openValuation, removeValuation, useOwnerFile } from "../../lib/capstack/store";

/* Every valuation the owner has started: what it's for, the date it's as of, where it stands. They share the
   business facts; each has its own questions, documents and report. */

export default function ValuationsPage() {
  const { file } = useOwnerFile();
  const router = useRouter();
  if (!file) return null;

  return (
    <>
      <div className="bg-[#ecebe2] px-5 pb-12 md:px-16">
        <AppHeader file={file} />
        <div className="flex max-w-[640px] flex-col gap-3">
          <h1 className="display m-0 text-[clamp(36px,4vw,56px)] font-normal leading-[1.04]">Valuations</h1>
          <p className="m-0 text-[17px] leading-[1.55] text-[#3d4a42]">
            One for each reason you need one. Your business facts are shared; each valuation asks only what its purpose needs, and has its own report.
          </p>
        </div>
      </div>
      <ul className="m-0 flex max-w-[960px] list-none flex-col px-5 pb-8 pt-10 md:px-16">
        {file.valuations.map((x) => {
          const d = deskOf({ ...file, active: x.id });
          const v = valuate(d);
          const report = chapters(d).find((c) => c.key === "report");
          const missing = missingDocs(d);
          const status = report?.status !== "done" ? "In progress" : missing.length ? "Report ready as a draft" : "Report ready";
          const open = x.id === file.valuation?.id;
          return (
            <li key={x.id} className="grid grid-cols-1 items-center gap-x-6 gap-y-2 border-t border-[#e3e4dc] py-5 last:border-b md:grid-cols-[minmax(0,1fr)_auto_auto]">
              <span className="flex flex-col gap-1">
                <span className="text-[18px] font-medium">
                  {ruleFor(x.purpose).label}
                  {open && <span className="ml-2 text-[13px] font-normal text-[#5d6a61]">open now</span>}
                </span>
                <span className="text-[14px] text-[#5d6a61]">
                  As of {longDate(x.asOf)} · {status}
                </span>
              </span>
              <span className="text-[20px] font-light tracking-[-0.02em]">{v.stage === "none" ? "–" : nairaRange(v.low, v.high)}</span>
              <span className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    openValuation(x.id);
                    router.push("/app");
                  }}
                  className="inline-flex min-h-10 items-center rounded-full bg-ink px-4 text-[13px] font-medium text-cream"
                >
                  Open
                </button>
                {file.valuations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Remove the "${ruleFor(x.purpose).short}" valuation? Its own answers go; your business facts and documents stay.`)) removeValuation(x.id);
                    }}
                    className="text-[13px] text-[#3d4a42] underline"
                  >
                    Remove
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="px-5 pb-24 md:px-16">
        <Link href="/app/new" className="inline-flex min-h-12 items-center rounded-full bg-lime px-6 text-[15px] font-medium text-green no-underline">
          + New valuation
        </Link>
      </div>
    </>
  );
}
