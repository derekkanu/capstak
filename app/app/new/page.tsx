"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SarahAvatar } from "../../components/product/Bits";
import { PURPOSES } from "../../lib/capstack/sarah";
import { startValuation, useOwnerFile } from "../../lib/capstack/store";

/* A new valuation: Sarah asks what it's for. The business facts carry over, so the owner only answers what this
   purpose needs on top. */

export default function NewValuation() {
  const { file } = useOwnerFile();
  const router = useRouter();
  if (!file) return null;
  const has = new Set(file.valuations.map((v) => v.purpose));
  return (
    <main className="flex min-h-svh flex-col bg-cream-soft">
      <div className="px-5 py-5 md:px-10">
        <Link href="/app" className="text-[14px] text-[#3d4a42]">
          ← Back to your desk
        </Link>
      </div>
      <div className="mx-auto flex w-full max-w-[520px] flex-col gap-6 px-5 pb-16 pt-[6vh]">
        <div className="flex items-center gap-3">
          <SarahAvatar size={48} />
          <span className="flex flex-col">
            <span className="text-[15px] font-medium">Sarah</span>
            <span className="text-[13px] text-[#5d6a61]">Your guide</span>
          </span>
        </div>
        <h1 className="display m-0 text-[34px] leading-[1.1] text-ink md:text-[40px]">What&rsquo;s this valuation for?</h1>
        <p className="m-0 text-[15px] leading-[1.55] text-[#3d4a42]">
          What it&rsquo;s for changes the questions, the documents it needs and what the report puts first. Everything you&rsquo;ve told me about{" "}
          {file.basics?.businessName ?? "your business"} carries over.
        </p>
        <div className="flex flex-col gap-2.5">
          {PURPOSES.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => {
                startValuation(p.key);
                router.push("/app");
              }}
              className="flex min-h-[60px] flex-col items-start justify-center gap-0.5 rounded-[14px] border border-[#d7d9cd] bg-cream-soft px-5 py-3 text-left transition-colors hover:border-ink"
            >
              <span className="text-[16px] font-medium">{p.label}</span>
              <span className="text-[13px] text-[#5d6a61]">
                {p.hint}
                {has.has(p.key) ? ". You have one of these already; this starts another." : ""}
              </span>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
