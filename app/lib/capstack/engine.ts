import { SECTORS, type Step } from "../quickEstimate";
import { checkup } from "./checkup";
import { naira } from "./format";
import { modelKeysFor, ruleFor } from "./purposes";
import type { AccountsKind, Basics, Doc, Model, Numbers, Party, Purpose, SalesBand, ValuationFile, YearsBand } from "./types";

/** what the engine reads: the business facts, plus the open valuation (its purpose and answers) when there is one */
export type Facts = {
  purpose?: Purpose | null;
  valuation?: ValuationFile | null;
  basics: Basics | null;
  numbers: Numbers | null;
  model: Model;
  docs: Doc[];
};

/**
 * The full valuation. The AI (later) only gathers and explains; this file sets the value, with fixed rules, so the
 * same answers always give the same result and every step can be shown.
 *
 * Three methods, each run only when it has enough to stand on, blended by weights set by what the valuation is
 * for (purposes.ts: a lender leans on what it owns and earns, an investor on what it will earn):
 *
 * 1. Comparison (market), the backbone, always runs. What's left for the owner a year (seller's discretionary
 *    earnings: profit before paying themselves) × the multiple buyers pay in the trade. The trade multiples are the
 *    quick estimate's (small-business sale data, about 2.6–2.7× earnings in 2025–26, taken ~20% lower for Nigeria's
 *    risk), moved up or down by size, track record, growth, records and the business-model answers. Checked
 *    against sales: buyers in a trade rarely pay more than a set share of a year's sales.
 *
 * 2. Income (future earnings), runs with 2+ years trading and last year's sales. Earnings after paying a manager
 *    to run it (a buyer has to replace the owner) are capitalised: value = E × (1 + g) / (d − g). The discount rate
 *    d is built up: the naira bond yield (~16.5%, Nov 2026) less Nigeria's default spread (5.5%), plus Nigeria's
 *    equity risk premium (12.6%), plus a small-business premium (12%), plus a specific-risk premium (0–10%) from
 *    the "How you make money" check-up (checkup.ts): about 36–46%, so buyers get their money back in roughly 2–4 years. g is a cautious 10% a year in Naira, well under inflation,
 *    so real growth isn't assumed. Like comparison, it's held under the trade's share of a year's sales.
 *
 * 3. Assets, the floor, runs once the numbers are in. What the equipment would sell for plus stock at 80% (a buyer
 *    pays less than cost for stock). The value never goes below it.
 *
 * Every method values the business before debts and without its cash, the way small businesses change hands;
 * "after debts" adds the cash and takes off what's owed.
 *
 * How sure we are is a score out of 100 from what's been given and backed up; the range narrows as it rises.
 */

// the return a buyer would want, built the way valuers do in a local currency (docs/valuation-benchmarks.md):
// the naira bond yield without its default spread, plus Nigeria's equity risk premium (Damodaran, Jan 2026),
// plus a premium for a small private business that's hard to sell
export const NAIRA_BOND_YIELD = 0.165;
export const NIGERIA_DEFAULT_SPREAD = 0.0552;
export const NIGERIA_EQUITY_PREMIUM = 0.1264;
export const SMALL_BUSINESS_PREMIUM = 0.12;
export const RISK_FREE = NAIRA_BOND_YIELD - NIGERIA_DEFAULT_SPREAD;
export const EQUITY_PREMIUM = NIGERIA_EQUITY_PREMIUM;
export const LONG_RUN_GROWTH = 0.1;
const STOCK_RECOVERY = 0.8;

const SALES_BAND_MID: Record<SalesBand, number> = {
  lt500k: 300_000,
  "500k-2m": 1_200_000,
  "2m-5m": 3_500_000,
  "5m-20m": 10_000_000,
  gt20m: 30_000_000,
};

const YEARS_TENURE: Record<YearsBand, "new" | "mid" | "established"> = {
  lt1: "new",
  "1-2": "new",
  "2-5": "mid",
  "5-10": "established",
  "10+": "established",
};

export const sectorOf = (key: Basics["sector"]) => SECTORS.find((s) => s.key === key) ?? SECTORS[3];

/** rounds to 2 significant figures: an estimate should not look more exact than it is */
export function nice(n: number) {
  if (n <= 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
}

// ---------- the first look: from the basics alone ----------

/**
 * Before the numbers are in, all we have is the trade and a rough size of sales. Small businesses sell for roughly
 * 0.4–0.8 of a year's sales depending on the trade; we use 75% of the trade's sales ceiling and keep the range
 * wide, because we don't know what's left over.
 */
export function firstLook(b: Basics) {
  const sector = sectorOf(b.sector);
  const yearlySales = SALES_BAND_MID[b.salesBand] * 12;
  let mid = yearlySales * sector.salesCap * 0.75;
  const tenure = YEARS_TENURE[b.years];
  if (tenure === "new") mid *= 0.8;
  else if (tenure === "established") mid *= 1.1;
  return { low: nice(mid * 0.55), mid: nice(mid), high: nice(mid * 1.45) };
}

// ---------- what the owner gave vs what we estimated ----------

export const isEstimated = (n: Numbers, id: string) => !!n.estimated?.includes(id);

/** an estimated "last year's sales" is only six months doubled: it tells us nothing new, so it's treated as not
 *  given (no growth evidence, no income method) */
export const known = (n: Numbers): Numbers => (isEstimated(n, "lastYearSales") ? { ...n, lastYearSales: null } : n);

// ---------- ask, then calculate: the finance figures, worked out from what the owner knows ----------

/** last month's costs from the parts an owner knows: everything that went out, and the part that stays the same
 *  in a slow month (rent and wages). When the owner chose their own "what was left", costs are what makes it add up. */
export function costsFromParts(p: { months: number[]; stockBought?: number; rent?: number; wages?: number; otherCosts?: number; ownLeft?: number }) {
  const rent = Math.max(0, p.rent ?? 0);
  const wages = Math.max(0, p.wages ?? 0);
  const sum = Math.max(0, p.stockBought ?? 0) + rent + wages + Math.max(0, p.otherCosts ?? 0);
  const lastSales = p.months[p.months.length - 1] || 0;
  const lastMonthCosts = typeof p.ownLeft === "number" ? Math.max(0, lastSales - p.ownLeft) : sum;
  return { lastMonthCosts, fixedCosts: Math.min(rent + wages, lastMonthCosts) };
}

export type FigureKey = "sales" | "costOfSales" | "grossProfit" | "grossMargin" | "running" | "left" | "netMargin" | "takeHome" | "afterPay";

/** each calculated figure's plain name, what accountants call it, and a one-line "What's this?" */
export const FIGURES: Record<FigureKey, { label: string; term: string | null; what: string; share?: boolean }> = {
  sales: { label: "What came in", term: "sales, or revenue", what: "All the money customers paid you last month, before any costs." },
  costOfSales: { label: "What you paid for what you sold", term: "cost of sales", what: "The stock, ingredients or materials that went into what you sold." },
  grossProfit: { label: "Left after paying for what you sold", term: "gross profit", what: "What came in, minus what you paid for the things you sold. Rent, wages and bills come out of this." },
  grossMargin: { label: "Of every ₦100, left after paying for what you sold", term: "gross margin", what: "Gross profit as a share of sales. It shows how much your prices are above what things cost you.", share: true },
  running: { label: "Rent, wages and everything else", term: "running costs, or overheads", what: "What it costs to keep the doors open, whatever you sell." },
  left: { label: "What's left for you, before you pay yourself", term: "net profit (here, before the owner's pay)", what: "What came in, minus everything the business spent. It's what a new owner would take home, so it's what buyers pay for." },
  netMargin: { label: "Of every ₦100, what's left for you", term: "net margin", what: "What's left for you as a share of sales.", share: true },
  takeHome: { label: "What you take home", term: "owner's drawings", what: "What you take out of the business for yourself in a normal month." },
  afterPay: { label: "Left after you pay yourself", term: "retained profit", what: "What stays in the business once you've taken your share. If it's below zero, you're taking out more than it makes." },
};

/** last month, in the figures accountants use, worked out from the owner's answers. null where we can't tell. */
export type Figures = Record<Exclude<FigureKey, "sales" | "left">, number | null> & { sales: number; left: number };

export function figures(n: Numbers): Figures {
  const sales = Math.max(0, n.months[n.months.length - 1] || 0);
  const costOfSales = typeof n.stockBought === "number" ? n.stockBought : null;
  const grossProfit = costOfSales === null ? null : sales - costOfSales;
  const left = sales - n.lastMonthCosts;
  const running = costOfSales === null ? null : n.lastMonthCosts - costOfSales;
  const takeHome = typeof n.takeHome === "number" ? n.takeHome : null;
  return {
    sales,
    costOfSales,
    grossProfit,
    grossMargin: grossProfit === null || sales <= 0 ? null : grossProfit / sales,
    running,
    left,
    netMargin: sales > 0 ? left / sales : null,
    takeHome,
    afterPay: takeHome === null ? null : left - takeHome,
  };
}

/** when the owner's own "what was left" is far enough from our sums to ask which is right (over 20%, and ₦50k) */
export function differsNotably(ours: number, theirs: number) {
  const gap = Math.abs(ours - theirs);
  return gap >= 50_000 && gap > Math.max(Math.abs(ours), Math.abs(theirs)) * 0.2;
}

// ---------- monthly picture ----------

/** sales, costs and what's left for each of the last six months. Costs are rebuilt from last month's: the fixed
 *  part stays, the rest moves with sales. */
export function monthly(n: Numbers) {
  const last = n.months[n.months.length - 1] || 0;
  const fixed = Math.min(n.fixedCosts, n.lastMonthCosts);
  const ratio = last > 0 ? Math.min(1, Math.max(0, (n.lastMonthCosts - fixed) / last)) : 0;
  const sales = n.months.map((m) => Math.max(0, m));
  const costs = sales.map((s) => Math.round(fixed + ratio * s));
  const left = sales.map((s, i) => s - costs[i]);
  return { sales, costs, left };
}

function average(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export type Trend = "shrinking" | "keeping-up" | "growing";

/** growing or shrinking: the last three months against the three before, and this year against last year */
export function trendOf(n: Numbers): Trend {
  const first = average(n.months.slice(0, 3));
  const recent = average(n.months.slice(3));
  let change = first > 0 ? recent / first - 1 : 0;
  if (n.lastYearSales && n.lastYearSales > 0) {
    // a year's change in Naira: prices alone rise ~15–20%, so only beyond that is real growth
    const yearly = (average(n.months) * 12) / n.lastYearSales - 1 - 0.18;
    change = (change + yearly) / 2;
  }
  if (change >= 0.08) return "growing";
  if (change <= -0.08) return "shrinking";
  return "keeping-up";
}

// ---------- the full valuation ----------

export type Method = {
  key: "comparison" | "income" | "assets";
  label: string;
  used: boolean;
  value: number;
  weight: number;
  /** one line on what it is, in plain words */
  what: string;
  /** why it was used or left out */
  note: string;
};

export type Boost = { key: string; label: string; gain: number; href: string };

export type Valuation =
  | { stage: "none" }
  | { stage: "first-look"; low: number; mid: number; high: number; confidence: number }
  | {
      stage: "full";
      low: number;
      mid: number;
      high: number;
      confidence: number;
      yearlySales: number;
      yearlyLeft: number;
      multiple: number;
      reasons: Step[];
      methods: Method[];
      discountRate: number | null;
      specificRisk: number;
      afterDebts: number;
      trend: Trend;
    };

/** how many of the check-up questions this valuation asks have been answered */
export function modelAnswered(m: Model, purpose?: Purpose | null) {
  return modelKeysFor(purpose).filter((k) => {
    const v = m[k];
    return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== "";
  }).length;
}

export const modelTotal = (purpose?: Purpose | null) => modelKeysFor(purpose).length;

/** what each accounting document adds to how sure we are. Audited accounts most (an accountant has checked them);
 *  management accounts Capstack drafted from the owner's answers count for half of ones an accountant prepared. */
export const ACCOUNTS_POINTS: Record<AccountsKind, number> = { audited: 9, management: 6, trial: 3, ledger: 2, chart: 1 };
const SUPPORTING_MAX = 3;

export const isAccounts = (k: Doc["kind"]): k is AccountsKind => k in ACCOUNTS_POINTS;

/** the best of each accounting document on file: an accountant's beats one we drafted */
export function accountsOnFile(docs: Doc[]): Partial<Record<AccountsKind, "drafted" | "real">> {
  const out: Partial<Record<AccountsKind, "drafted" | "real">> = {};
  for (const d of docs) if (isAccounts(d.kind)) out[d.kind] = out[d.kind] === "real" || !d.drafted ? "real" : "drafted";
  return out;
}

/** the accounting documents this valuation needs that aren't on file yet (drafted management accounts count) */
export function missingDocs(f: Pick<Facts, "purpose" | "docs">): AccountsKind[] {
  const have = accountsOnFile(f.docs);
  return ruleFor(f.purpose).required.filter((k) => !have[k]);
}

function docsScore(docs: Doc[]) {
  const have = accountsOnFile(docs);
  let s = 0;
  for (const [k, how] of Object.entries(have) as [AccountsKind, "drafted" | "real"][]) s += how === "drafted" ? Math.round(ACCOUNTS_POINTS[k] / 2) : ACCOUNTS_POINTS[k];
  return s + Math.min(SUPPORTING_MAX, docs.filter((d) => !isAccounts(d.kind)).length);
}

/** what's been given and backed up, out of 100 */
export function confidenceOf(f: Facts) {
  let s = 0;
  if (f.basics) s += 20;
  if (f.numbers) {
    const n = known(f.numbers);
    s += 25;
    // our estimates fill a gap, but we haven't learned anything: they don't count as the owner's own figures
    if (isEstimated(n, "lastMonthCosts")) s -= 6;
    if (isEstimated(n, "fixedCosts")) s -= 6;
    if (isEstimated(n, "stockBought")) s -= 6;
    if (isEstimated(n, "stock")) s -= 2;
    if (n.records === "bank") s += 10;
    else if (n.records === "some") s += 5;
    if (n.lastYearSales) s += 8;
  }
  s += Math.round((modelAnswered(f.model, f.purpose) / modelTotal(f.purpose)) * 15);
  s += docsScore(f.docs);
  return Math.min(100, s);
}

export const DOC_NAMES: Record<AccountsKind, { label: string; add: string }> = {
  audited: { label: "Audited accounts", add: "Add your audited accounts" },
  management: { label: "Management accounts", add: "Add management accounts, or let us draft them" },
  trial: { label: "Trial balance", add: "Add a trial balance" },
  ledger: { label: "General ledger", add: "Add the general ledger" },
  chart: { label: "Chart of accounts", add: "Add the chart of accounts" },
};

/** "good" or "high": the level is shown in green */
export const confidenceIsGood = (score: number) => score >= 60;

export function confidenceLabel(score: number) {
  if (score < 35) return "Low";
  if (score < 60) return "Medium";
  if (score < 80) return "Good";
  return "High";
}

/** the range: ±38% when we know only the basics, down to ±12% for a full, backed-up file */
export const spreadFor = (score: number) => 0.45 - 0.33 * (score / 100);

/** what to add next to be surer, biggest gain first. Documents this valuation needs come first among documents. */
export function boosts(f: Facts): Boost[] {
  const out: Boost[] = [];
  if (!f.basics) out.push({ key: "basics", label: "Tell us the basics", gain: 20, href: "/app/file/basics" });
  if (!f.numbers) out.push({ key: "numbers", label: "Add your sales and costs", gain: 25, href: "/app/file/numbers" });
  const have = accountsOnFile(f.docs);
  const required = ruleFor(f.purpose).required;
  // a valuation that needs no documents still gets surer with management accounts
  const wanted: AccountsKind[] = required.length ? required : ["management"];
  for (const k of wanted) {
    if (have[k] === "real") continue;
    const gain = have[k] === "drafted" ? ACCOUNTS_POINTS[k] - Math.round(ACCOUNTS_POINTS[k] / 2) : ACCOUNTS_POINTS[k];
    const label = have[k] === "drafted" ? "Swap our draft for your accountant's management accounts" : DOC_NAMES[k].add;
    out.push({ key: `doc-${k}`, label, gain, href: `/app/documents?kind=${k}` });
  }
  const total = modelTotal(f.purpose);
  const left = total - modelAnswered(f.model, f.purpose);
  if (left > 0)
    out.push({
      key: "model",
      label: `Finish how you make money (${left} question${left === 1 ? "" : "s"} left)`,
      gain: Math.round((left / total) * 15),
      href: "/app/file/model",
    });
  if (f.numbers) {
    const rough = ["lastMonthCosts", "fixedCosts", "stockBought"].filter((id) => isEstimated(f.numbers!, id)).length;
    if (rough) out.push({ key: "costs", label: "Check your costs against your records", gain: rough * 6, href: "/app/file/numbers" });
  }
  if (f.numbers && !known(f.numbers).lastYearSales)
    out.push({ key: "lastyear", label: "Add last year's sales, even rough", gain: 8, href: "/app/file/numbers" });
  const supporting = f.docs.filter((d) => !isAccounts(d.kind)).length;
  if (supporting < SUPPORTING_MAX)
    out.push({ key: "docs", label: "Add bank statements, POS slips or receipts", gain: SUPPORTING_MAX - supporting, href: "/app/documents?kind=bank" });
  return out.sort((a, b) => b.gain - a.gain);
}

export function valuate(f: Facts): Valuation {
  if (!f.basics) return { stage: "none" };
  const confidence = confidenceOf(f);
  if (!f.numbers) return { stage: "first-look", ...firstLook(f.basics), confidence };

  const b = f.basics;
  const n = known(f.numbers);
  const m = f.model;
  const sector = sectorOf(b.sector);
  const { sales, left } = monthly(n);
  const yearlySales = average(sales) * 12;
  const yearlyLeft = average(left) * 12;
  const trend = trendOf(n);
  const tenure = YEARS_TENURE[b.years];

  const reasons: Step[] = [];
  const add = (label: string, delta: number, why: string) => reasons.push({ label, delta, why });

  // the quick estimate's adjustments, now on real figures
  if (yearlyLeft < 6_000_000) add("Small earnings", -0.2, "Under ₦500k a month left; small businesses sell for less");
  else if (yearlyLeft >= 120_000_000) add("Larger business", 0.6, "Over ₦10M a month left; buyers pay more for scale");
  else if (yearlyLeft >= 36_000_000) add("Mid-sized business", 0.3, "Over ₦3M a month left; more buyers can see the value");
  if (tenure === "new") add("Under 2 years", -0.4, "A short track record is a bigger risk for a buyer");
  else if (tenure === "established") add("5+ years trading", 0.3, "A long track record makes the earnings believable");
  if (trend === "shrinking") add("Sales shrinking", -0.4, "Buyers price in the fall continuing");
  else if (trend === "growing") add("Growing faster than prices", 0.4, "Real growth, not just inflation");
  if (n.records === "cash") add("Mostly cash, few records", -0.2, "Earnings a buyer can't check are worth less");
  else if (n.records === "bank") add("Sales go through the bank", 0.1, "A buyer can check the earnings");

  // the business-model answers: each one shows a risk a buyer would price in
  if (m.withoutYou === "no") add("Depends on you", -0.4, "If it stops without you, a buyer is buying a job, not a business");
  else if (m.withoutYou === "yes") add("Runs without you", 0.3, "A buyer can take over without losing the customers");
  if (m.bigCustomer === "half") add("One customer is half your sales", -0.3, "Lose them and half the business goes with them");
  else if (m.bigCustomer === "little") add("No customer you can't lose", 0.1, "Sales are spread across many buyers");
  if (m.repeat === "most") add("Customers come back", 0.2, "Repeat sales are the easiest to count on");
  else if (m.repeat === "new") add("Mostly new customers each time", -0.2, "Sales have to be won again every month");
  if (m.supplier === "badly") add("Relies on one supplier", -0.3, "If they stop selling to you, the business stops");
  if (m.streams === "many") add("Several ways money comes in", 0.1, "One slow line doesn't sink the month");
  if (m.mustHave === "person") add("Relies on one key person", -0.2, "If they leave, a buyer loses what makes it work");
  if (m.premises === "short") add("Short or no lease", -0.1, "The location, and its customers, could be lost");
  else if (m.premises === "own") add("Owns its premises", 0.1, "No landlord can move it on");
  // the check-up's newer questions
  if (m.steady === "regular") add("Money comes in regularly", 0.2, "Contracts, fees or standing orders are the most predictable sales");
  else if (m.steady === "oneoff") add("Mostly one-off sales", -0.1, "Each month starts from zero");
  if (m.copy === "easy") add("Easy to copy", -0.2, "A competitor needs only money and a shop");
  else if (m.copy === "skills" || m.copy === "trust" || m.copy === "licence") add("Hard to copy", 0.1, "What you earn is protected from the shop next door");
  if (m.keyStaff === "badly") add("Rests on one worker", -0.1, "If they left, sales would drop");
  if (m.priceRise === "stay") add("Customers would pay a little more", 0.1, "They come for more than the price");
  else if (m.priceRise === "leave") add("Customers come for the price", -0.1, "They'd leave for a cheaper shop");

  const raw = sector.multiple + reasons.reduce((t, s) => t + s.delta, 0);
  const multiple = Math.min(4.5, Math.max(1, Math.round(raw * 10) / 10));

  // 1. comparison
  const salesCeiling = yearlySales * sector.salesCap;
  let comparison = Math.max(0, yearlyLeft) * multiple;
  const capped = salesCeiling > 0 && comparison > salesCeiling;
  if (capped) comparison = salesCeiling;

  // 2. income: earnings after paying someone to run it, capitalised at a rate built from Nigeria's
  const managerWage = Math.min(1_500_000, Math.max(150_000, (yearlySales / 12) * 0.1)) * 12;
  const normalised = yearlyLeft - managerWage;
  // the part of the return that belongs to this business alone, from the check-up's strengths and weaknesses
  const specific = checkup(m).specificRisk;
  const rule = ruleFor(f.purpose);
  const discountRate = RISK_FREE + EQUITY_PREMIUM + SMALL_BUSINESS_PREMIUM + specific;
  const incomeOk = tenure !== "new" && !!n.lastYearSales && normalised > 0;
  const incomeRaw = incomeOk ? (normalised * (1 + LONG_RUN_GROWTH)) / (discountRate - LONG_RUN_GROWTH) : 0;
  const income = salesCeiling > 0 ? Math.min(incomeRaw, salesCeiling) : incomeRaw;

  // 3. assets
  const assets = Math.max(0, n.equipment) + Math.max(0, n.stock) * STOCK_RECOVERY;

  const methods: Method[] = [
    {
      key: "comparison",
      label: "What similar businesses sell for",
      used: comparison > 0,
      value: comparison,
      weight: comparison > 0 ? rule.weights.comparison : 0,
      what: `What's left for you a year × ${multiple.toFixed(1)}, what buyers typically pay in ${sector.label.toLowerCase()}`,
      note:
        comparison <= 0
          ? "Nothing is left at the end of the month yet, so a buyer would pay for what it owns instead"
          : capped
            ? `Capped at ${Math.round(sector.salesCap * 100)}% of a year's sales: buyers in this trade rarely pay more`
            : "The main method for small businesses, used by brokers",
    },
    {
      key: "income",
      label: "What it should earn from here",
      used: incomeOk,
      value: income,
      weight: incomeOk ? rule.weights.income : 0,
      what: `Earnings after paying a manager, at a ${Math.round(discountRate * 100)}% return a buyer would want in Nigeria`,
      note: incomeOk
        ? "Used because you have two or more years of believable sales"
        : tenure === "new"
          ? "Left out until the business has two years of history"
          : !n.lastYearSales
            ? "Left out until you add last year's sales"
            : "Left out: after paying a manager, too little is left to count on",
    },
    {
      key: "assets",
      label: "What it owns",
      used: assets > 0,
      value: assets,
      weight: assets > 0 ? rule.weights.assets : 0,
      what: "Equipment at what it would sell for today, plus stock at 80% of its cost",
      note: "The floor: the business is never worth less than this",
    },
  ];

  const totalWeight = methods.reduce((t, x) => t + x.weight, 0);
  const blended = totalWeight > 0 ? methods.reduce((t, x) => t + x.value * x.weight, 0) / totalWeight : 0;
  const mid = Math.max(blended, assets);
  // a valuation that's only for curiosity stays a rough range, however much is backed up
  const spread = Math.max(spreadFor(confidence), rule.minSpread);

  return {
    stage: "full",
    low: nice(mid * (1 - spread)),
    mid: nice(mid),
    high: nice(mid * (1 + spread)),
    confidence,
    yearlySales,
    yearlyLeft,
    multiple,
    reasons,
    methods,
    discountRate: incomeOk ? discountRate : null,
    specificRisk: specific,
    afterDebts: nice(Math.max(0, mid + Math.max(0, n.cash) - Math.max(0, n.owed))),
    trend,
  };
}

// ---------- what the report puts first, by what the valuation is for ----------

export type PurposeView =
  | { kind: "none" }
  | {
      kind: "loan";
      borrow: number | null;
      /** what the business pays each month on loans it has now */
      repaying: number;
      /** what it could safely repay each month: what's left, less current repayments, with a third kept back */
      safeRepayment: number;
      /** months to repay what they want to borrow at that pace, before interest */
      months: number | null;
      /** what a lender could take as security, at what it would fetch in a hurry */
      security: number;
      securityKinds: string[];
    }
  | {
      kind: "invest";
      share: number | null;
      amount: number | null;
      shareLow: number;
      shareMid: number;
      shareHigh: number;
      /** what their money and share say the business was worth before they put it in */
      impliedBefore: number | null;
    }
  | { kind: "sell"; asking: number; walkAway: number; keeps: string[]; handover: string | null; notes: string[] }
  | { kind: "legal"; asOf: string; matter: string | null; parties: (Party & { low: number; mid: number; high: number })[] };

const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);

export function forPurpose(f: Facts, v: Valuation): PurposeView {
  if (v.stage !== "full" || !f.numbers) return { kind: "none" };
  const a = f.valuation?.answers ?? {};
  const n = f.numbers;
  switch (f.purpose) {
    case "loan": {
      const repaying = num(a.repaying) ?? 0;
      const safeRepayment = Math.max(0, (v.yearlyLeft / 12 - repaying) / 1.5);
      const borrow = num(a.borrow);
      const kinds = Array.isArray(a.security) ? (a.security as string[]) : [];
      // in a hurry, equipment fetches about 60% of its second-hand value, stock about half
      const security = (kinds.includes("equipment") ? n.equipment * 0.6 : 0) + (kinds.includes("stock") ? n.stock * 0.5 : 0);
      return {
        kind: "loan",
        borrow,
        repaying,
        safeRepayment: nice(safeRepayment),
        months: borrow && safeRepayment > 0 ? Math.ceil(borrow / safeRepayment) : null,
        security: nice(security),
        securityKinds: kinds,
      };
    }
    case "invest": {
      const share = num(a.share);
      const amount = num(a.amount);
      const s = share ? Math.min(100, Math.max(0, share)) / 100 : 0;
      return {
        kind: "invest",
        share,
        amount,
        shareLow: nice(v.low * s),
        shareMid: nice(v.mid * s),
        shareHigh: nice(v.high * s),
        impliedBefore: share && amount ? nice(amount / s - amount) : null,
      };
    }
    case "sell": {
      const goes = Array.isArray(a.transfers) ? (a.transfers as string[]) : [];
      const notes: string[] = [];
      if (goes.length && !goes.includes("equipment") && n.equipment > 0)
        notes.push(`You're keeping the equipment, so take about ${naira(n.equipment)} off the price, or sell it separately.`);
      if (a.handover === "none" && f.model.withoutYou !== "yes") notes.push("The business leans on you and you won't stay to hand over: a buyer will offer less, or ask you to stay a few months.");
      if (goes.length && !goes.includes("customers")) notes.push("Without your customer list and contacts, a buyer gets less of what earns the money.");
      return {
        kind: "sell",
        // list a little above the middle to leave room to negotiate, never above the top of the range
        asking: nice(Math.min(v.high, v.mid * 1.1)),
        walkAway: v.low,
        keeps: goes,
        handover: typeof a.handover === "string" ? a.handover : null,
        notes,
      };
    }
    case "legal": {
      const parties = Array.isArray(a.parties) ? (a.parties as Party[]).filter((p) => p && p.name) : [];
      return {
        kind: "legal",
        asOf: f.valuation?.asOf ?? "",
        matter: typeof a.matter === "string" ? a.matter : null,
        parties: parties.map((p) => {
          const s = Math.min(100, Math.max(0, p.share || 0)) / 100;
          return { ...p, low: nice(v.low * s), mid: nice(v.mid * s), high: nice(v.high * s) };
        }),
      };
    }
    default:
      return { kind: "none" };
  }
}
