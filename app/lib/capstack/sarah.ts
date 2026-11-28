import { boosts, DOC_NAMES, missingDocs, modelAnswered, modelTotal, monthly, valuate } from "./engine";
import { lastSixMonths, naira, nairaRange } from "./format";
import { PURPOSE_ORDER, PURPOSE_RULES, ruleFor } from "./purposes";
import { VALUATION_QUESTIONS, valuationAnswered } from "./questions";
import type { Desk, Purpose } from "./types";

/* What Sarah says. She always says one thing: the single next step, why it matters, and what the owner gets for
   it. Everything she says is written for why they came (the purpose they picked when they signed up). */

export const PURPOSES: { key: Purpose; label: string; hint: string }[] = PURPOSE_ORDER.map((k) => ({
  key: k,
  label: PURPOSE_RULES[k].label,
  hint: PURPOSE_RULES[k].hint,
}));

/** who the owner will show this to */
export function audience(p: Purpose | null | undefined) {
  return ruleFor(p).audience;
}

export function welcomeLine(p: Purpose | null) {
  switch (p) {
    case "sell":
      return "You're getting ready to sell. In about ten minutes, you'll know what your business is worth and why.";
    case "loan":
      return "You need a value you can take to a lender. In about ten minutes you'll have one, with every reason written down.";
    case "invest":
      return "You're bringing someone in. In about ten minutes, you'll know what your business is worth and why.";
    case "legal":
      return "You need a value that holds up. In about fifteen minutes you'll have one, with every reason and document written down.";
    case "curious":
      return "You want to know what your business is worth. In about ten minutes, you will, and why.";
    default:
      return "In about ten minutes, you'll know what your business is worth and why.";
  }
}

export type NextStep = { key: string; message: string; cta: string; href: string };

type F = Pick<Desk, "purpose" | "basics" | "numbers" | "model" | "docs"> & Partial<Pick<Desk, "chapterUpdatedAt" | "valuation">>;

/** this valuation has its own questions (chapter 04) still to answer */
const extrasLeft = (f: F) => !!f.purpose && VALUATION_QUESTIONS[f.purpose].length > 0 && !valuationAnswered(f.purpose, f.valuation?.answers ?? {});

/** numbers older than this get a nudge: a value is only as current as the sales behind it */
export const REFRESH_DAYS = 30;

const daysSince = (iso: string | undefined, now: Date) => (iso ? (now.getTime() - new Date(iso).getTime()) / 86_400_000 : 0);

/** "27 Nov" */
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function nextStep(f: F, now = new Date()): NextStep {
  const who = audience(f.purpose);
  if (!f.basics)
    return {
      key: "basics",
      message: `Let's start with the basics ${who} asks first: what you do, where, and for how long. Two minutes, and you'll get a first look at your value straight after.`,
      cta: "Start with the basics",
      href: "/app/file/basics",
    };

  const v = valuate(f);
  if (!f.numbers && v.stage === "first-look")
    return {
      key: "numbers",
      message: `Here's your first look: ${nairaRange(v.low, v.high)}. It's wide because I don't know your sales and costs yet. Three minutes on those and it gets much tighter.`,
      cta: "Add your sales and costs",
      href: "/app/file/numbers",
    };

  const total = modelTotal(f.purpose);
  const left = total - modelAnswered(f.model, f.purpose);
  if (left > 0) {
    const opener = f.numbers ? monthNote(f) : "";
    const started = left < total;
    return {
      key: "model",
      message: `${opener}Next, ${who} will want to know how steady your customers and suppliers are. ${left} quick question${left === 1 ? "" : "s"}, and each one can move your value.`,
      cta: started ? "Carry on with chapter 03" : "Start chapter 03",
      href: "/app/file/model",
    };
  }

  if (extrasLeft(f))
    return {
      key: "valuation",
      message: `Next, a few questions only this valuation needs, so the report leads with what ${who} looks for: ${ruleFor(f.purpose).emphasis.toLowerCase()}.`,
      cta: "Start chapter 04",
      href: "/app/file/valuation",
    };

  if (daysSince(f.chapterUpdatedAt?.numbers, now) > REFRESH_DAYS)
    return {
      key: "refresh",
      message: `It's been over a month since you updated your numbers. Add the latest month's sales and costs so what ${f.basics.businessName} is worth stays current.`,
      cta: "Update your numbers",
      href: "/app/file/numbers",
    };

  const missing = missingDocs(f);
  if (missing.length) {
    const first = missing[0];
    const list = missing.map((k) => DOC_NAMES[k].label.toLowerCase());
    return {
      key: "docs",
      message: `Your report is ready as a draft. For ${who}, it needs ${list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`}.${first === "management" || missing.includes("management") ? " No accountant? I can draft simple management accounts from your answers for you to check." : ""}`,
      cta: first === "management" ? "Add or draft management accounts" : `Add ${DOC_NAMES[first].label.toLowerCase()}`,
      href: `/app/documents?kind=${first}`,
    };
  }

  const top = boosts(f)[0];
  return {
    key: "report",
    message: `Your report is ready to share: what ${f.basics.businessName} is worth, how sure we are, and every reason.${top ? ` If you want it even surer: ${top.label.toLowerCase()}.` : ""}`,
    cta: "Open your report",
    href: "/app/report",
  };
}

/** one honest line about the latest month against the others */
function monthNote(f: F) {
  if (!f.numbers) return "";
  const { sales } = monthly(f.numbers);
  const names = lastSixMonths();
  const last = sales[sales.length - 1];
  const best = Math.max(...sales);
  const worst = Math.min(...sales);
  if (last === best && last > worst) return `${names[5]} was your best month of the last six. `;
  if (last === worst && last < best) return `${names[5]} was a slower month, ${naira(best - last)} under your best. That's normal, and we account for it. `;
  return "Your numbers are in. ";
}

export type ChapterStatus = "todo" | "started" | "done" | "locked";

export type Chapter = {
  key: "basics" | "numbers" | "model" | "valuation" | "report";
  no: string;
  title: string;
  covers: string;
  gives: string;
  minutes: number | null;
  status: ChapterStatus;
  detail: string | null;
  /** when it was last saved, for chapters that are done */
  updatedAt: string | null;
  href: string;
};

export function chapters(f: F): Chapter[] {
  const answered = modelAnswered(f.model, f.purpose);
  const total = modelTotal(f.purpose);
  const missing = missingDocs(f);
  const allDocs = f.docs.length;
  const extras = f.purpose ? VALUATION_QUESTIONS[f.purpose] : [];
  const extrasDone = !extrasLeft(f);
  const extrasStarted = Object.keys(f.valuation?.answers ?? {}).length > 0;
  const reportReady = !!(f.basics && f.numbers && answered === total && extrasDone);
  const list: Chapter[] = [
    {
      key: "basics",
      no: "01",
      title: "About your business",
      covers: "What you do, where, and how long you've been open",
      gives: f.basics ? "Gave you your first look" : "Gives you a first look at what it's worth",
      minutes: 2,
      status: f.basics ? "done" : "todo",
      detail: f.basics ? `${f.basics.businessName}, ${f.basics.city}, ${f.basics.people} ${f.basics.people === 1 ? "person" : "people"}` : null,
      href: "/app/file/basics",
      updatedAt: f.basics ? (f.chapterUpdatedAt?.basics ?? null) : null,
    },
    {
      key: "numbers",
      no: "02",
      title: "Your sales and costs",
      covers: "What comes in, what goes out, what's left for you, and what you own and owe",
      gives: f.numbers ? "Gave you your numbers and a tighter range" : "Gives you your numbers and a much tighter range",
      minutes: 3,
      status: f.numbers ? "done" : "todo",
      detail: f.numbers
        ? allDocs
          ? `Backed by ${allDocs} document${allDocs === 1 ? "" : "s"}.${missing.length ? ` This valuation still needs ${missing.map((k) => DOC_NAMES[k].label.toLowerCase()).join(", ")}.` : ""}`
          : "Not backed by documents yet. Your accounts, or a set we draft from your answers, would make us much surer."
        : "Back it up with your accounts if you have them.",
      href: "/app/file/numbers",
      updatedAt: f.numbers ? (f.chapterUpdatedAt?.numbers ?? null) : null,
    },
    {
      key: "model",
      no: "03",
      title: "How you make money",
      covers: "Your customers, your suppliers, and how the business runs without you",
      gives: `A check-up on what makes it worth more, and what holds it back`,
      minutes: 4,
      status: answered === total ? "done" : answered > 0 ? "started" : "todo",
      detail: answered > 0 && answered < total ? `${answered} of ${total} answered` : null,
      href: "/app/file/model",
      updatedAt: answered ? (f.chapterUpdatedAt?.model ?? null) : null,
    },
  ];
  if (extras.length)
    list.push({
      key: "valuation",
      no: "04",
      title: "About this valuation",
      covers: ruleFor(f.purpose).emphasis,
      gives: `Gives the report what ${audience(f.purpose)} will look for first`,
      minutes: 2,
      status: extrasDone ? "done" : extrasStarted ? "started" : "todo",
      detail: extrasDone ? ruleFor(f.purpose).emphasis : null,
      href: "/app/file/valuation",
      updatedAt: extrasDone ? (f.valuation?.updatedAt ?? null) : null,
    });
  list.push(
    {
      key: "report",
      no: "",
      title: "Your report",
      covers: `What it's worth, with every reason, ready to share with ${audience(f.purpose)}`,
      gives: reportReady
        ? missing.length
          ? "Ready as a draft, until the documents are in"
          : "Ready to open and share"
        : `Opens when 01 to ${extras.length ? "04" : "03"} are done`,
      minutes: null,
      status: reportReady ? "done" : "locked",
      detail: null,
      href: "/app/report",
      updatedAt: null,
    });
  return list;
}
