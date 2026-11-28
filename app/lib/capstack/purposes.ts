import type { AccountsKind, ModelKey, Purpose } from "./types";

/* What a valuation is FOR changes everything: who reads it, which questions Sarah asks, which documents it needs,
   how the methods are weighed, and what the report puts first. One owner can have several valuations, one per
   purpose (a loan now, a sale later); the business facts underneath are shared.

   Weights are each method's share of the blend before it's normalised (see engine.ts and
   docs/valuation-benchmarks.md, section 4). */

export type Depth = "light" | "standard" | "full";

export type PurposeRule = {
  key: Purpose;
  label: string;
  hint: string;
  /** short name for tabs */
  short: string;
  /** who the owner will show it to */
  audience: string;
  /** how deep the "How you make money" check-up goes */
  depth: Depth;
  /** accounting documents this valuation needs before its report stops being a draft */
  required: AccountsKind[];
  weights: { comparison: number; income: number; assets: number };
  /** the range is never narrower than this (a share of the middle), whatever the documents */
  minSpread: number;
  /** what the report leads with, in one line */
  emphasis: string;
};

export const ALL_ACCOUNTS: AccountsKind[] = ["audited", "management", "trial", "ledger", "chart"];

export const PURPOSE_RULES: Record<Purpose, PurposeRule> = {
  curious: {
    key: "curious",
    label: "I'm just curious",
    hint: "See what it's worth, no pressure",
    short: "Just curious",
    audience: "anyone valuing a business",
    depth: "light",
    required: [],
    weights: { comparison: 1, income: 0.5, assets: 0.25 },
    minSpread: 0.2,
    emphasis: "A rough range, from your answers alone",
  },
  loan: {
    key: "loan",
    label: "I need it for a loan",
    hint: "Show a lender what the business is worth",
    short: "Loan",
    audience: "a lender",
    depth: "standard",
    required: ["audited", "management"],
    // a lender looks at what it owns (security) and what it earns (repayments) more than at sale prices
    weights: { comparison: 1, income: 0.75, assets: 0.75 },
    minSpread: 0.12,
    emphasis: "What it can repay each month, and what stands behind the loan",
  },
  invest: {
    key: "invest",
    label: "For an investor or partner",
    hint: "Agree a fair value before anyone buys in",
    short: "Investor",
    audience: "an investor",
    depth: "full",
    required: ["audited", "management"],
    // an investor buys a share of what it will earn
    weights: { comparison: 1, income: 1, assets: 0.25 },
    minSpread: 0.12,
    emphasis: "A fair price for a share of the business",
  },
  sell: {
    key: "sell",
    label: "I'm getting ready to sell",
    hint: "Know your price before a buyer names theirs",
    short: "Selling",
    audience: "a buyer",
    depth: "full",
    required: ALL_ACCOUNTS,
    weights: { comparison: 1, income: 0.5, assets: 0.25 },
    minSpread: 0.12,
    emphasis: "An asking price you can defend, and what goes with the business",
  },
  legal: {
    key: "legal",
    label: "For a legal matter",
    hint: "A partner dispute, a merger, a buyout or a divorce",
    short: "Legal",
    audience: "the other side and their advisers",
    depth: "full",
    required: ALL_ACCOUNTS,
    // a value that holds up: every method counts, none dominates
    weights: { comparison: 1, income: 0.75, assets: 0.5 },
    minSpread: 0.12,
    emphasis: "What it was worth on the date, and each owner's part",
  },
  other: {
    key: "other",
    label: "Something else",
    hint: "Insurance, a family matter, planning ahead",
    short: "Other",
    audience: "anyone valuing a business",
    depth: "light",
    required: [],
    weights: { comparison: 1, income: 0.5, assets: 0.25 },
    minSpread: 0.2,
    emphasis: "A careful range, with every reason",
  },
};

export const PURPOSE_ORDER: Purpose[] = ["curious", "sell", "loan", "invest", "legal", "other"];

export const ruleFor = (p: Purpose | null | undefined): PurposeRule => PURPOSE_RULES[p ?? "curious"] ?? PURPOSE_RULES.curious;

/** The check-up questions each depth asks, in the order Sarah asks them. */
const LIGHT: ModelKey[] = ["bigCustomer", "repeat", "withoutYou", "supplier", "edge"];
const STANDARD: ModelKey[] = [...LIGHT, "steady", "streams", "mustHave", "premises"];
const FULL: ModelKey[] = ["whoBuys", ...STANDARD.slice(0, 4), "keyStaff", "edge", "priceRise", "copy", "channels", "steady", "streams", "mustHave", "premises"];

export const DEPTH_KEYS: Record<Depth, ModelKey[]> = { light: LIGHT, standard: STANDARD, full: FULL };

export const modelKeysFor = (p: Purpose | null | undefined) => DEPTH_KEYS[ruleFor(p).depth];

/** "YYYY-MM-DD" for today, in local time */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** "28 November 2026" */
export const longDate = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
