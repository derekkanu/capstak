import type { OwnerReliance, Records, SectorKey } from "../quickEstimate";

/* An owner's file: everything Capstack knows about one business, as the owner gave it. Saved in the browser for
   now (store.ts); the shapes are what a server will store later. */

export type Purpose = "curious" | "sell" | "loan" | "invest" | "legal" | "other";

export type YearsBand = "lt1" | "1-2" | "2-5" | "5-10" | "10+";
export type SalesBand = "lt500k" | "500k-2m" | "2m-5m" | "5m-20m" | "gt20m";

/** Chapter 01: the basics a buyer asks first. */
export type Basics = {
  businessName: string;
  sector: SectorKey;
  city: string;
  years: YearsBand;
  people: number;
  salesBand: SalesBand;
};

/** Chapter 02: sales, costs, what it owns and owes. Monthly figures in Naira. */
export type Numbers = {
  /** the last six months' sales, oldest first; the last one is last month */
  months: number[];
  /** last month's costs in the parts an owner knows (files from before Dec 2026 have only the totals below) */
  stockBought?: number;
  rent?: number;
  wages?: number;
  otherCosts?: number;
  /** what the owner takes home from the business in a normal month */
  takeHome?: number;
  /** the owner's own "what was left last month", when they chose it over our sums */
  ownLeft?: number;
  /** calculated: everything that went out last month, not counting what the owner paid themselves */
  lastMonthCosts: number;
  /** calculated: the part of those costs that stays the same even in a slow month (rent + wages) */
  fixedCosts: number;
  /** all of last year's sales, if the owner knows it roughly */
  lastYearSales: number | null;
  /** what the equipment, vehicles and fittings would sell for today */
  equipment: number;
  stock: number;
  cash: number;
  /** loans, supplier debts, anything the business owes */
  owed: number;
  records: Records;
  /** answers that are exactly the estimate we offered (the owner tapped "Use"): they count as rough, not as known */
  estimated?: string[];
};

/** Chapter 03: how the business makes money, asked as plain questions. Each answer can move the value. */
export type Model = Partial<{
  bigCustomer: "little" | "quarter" | "half";
  repeat: "most" | "some" | "new";
  supplier: "fine" | "while" | "badly";
  withoutYou: OwnerReliance;
  edge: string;
  channels: string[];
  streams: "one" | "few" | "many";
  mustHave: "location" | "equipment" | "licence" | "person" | "nothing";
  premises: "own" | "long" | "short" | "none";
  // the Business Model Canvas check-up (Dec 2026)
  whoBuys: "people" | "businesses" | "government" | "mix";
  steady: "regular" | "mix" | "oneoff";
  priceRise: "stay" | "some" | "leave";
  keyStaff: "no" | "while" | "badly";
  copy: "easy" | "skills" | "licence" | "trust";
}>;

export const MODEL_KEYS = [
  "bigCustomer",
  "repeat",
  "supplier",
  "withoutYou",
  "edge",
  "channels",
  "streams",
  "mustHave",
  "premises",
  "whoBuys",
  "steady",
  "priceRise",
  "keyStaff",
  "copy",
] as const;

export type ModelKey = (typeof MODEL_KEYS)[number];

/** The five accounting documents an advisor asks for, then other proof (bank statements, POS slips...). */
export type AccountsKind = "audited" | "management" | "trial" | "ledger" | "chart";
export type DocKind = AccountsKind | "bank" | "pos" | "receipts" | "stock" | "other";

/** `drafted`: management accounts Capstack drafted from the owner's answers and the owner confirmed */
export type Doc = { id: string; kind: DocKind; name: string; size: number; addedAt: string; drafted?: boolean };

/** One person's part in the business, for a legal or partner valuation. */
export type Party = { name: string; share: number; putIn: number };

/** One valuation: what it's for, the date it's as of, its own answers and its report. The business facts it
 *  stands on (basics, numbers, how it makes money, documents) are the owner file's, shared by every valuation. */
export type ValuationFile = {
  id: string;
  purpose: Purpose;
  /** the date the value is as of (YYYY-MM-DD) */
  asOf: string;
  /** the answers only this purpose asks (chapter 04) */
  answers: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

/** What's stored for each email. */
export type OwnerFile = {
  name: string;
  email: string;
  valuations: ValuationFile[];
  /** the valuation open on the desk */
  active: string | null;
  basics: Basics | null;
  numbers: Numbers | null;
  model: Model;
  docs: Doc[];
  /** when each chapter was last saved: the file is kept up to date over time, not filled once */
  chapterUpdatedAt?: Partial<Record<"basics" | "numbers" | "model" | "valuation", string>>;
  /** ids of Sarah's findings the owner has seen (clears the notification bar) */
  seenInsights?: string[];
  /** whether the owner lets Capstack use their figures, without their name, to build benchmarks */
  consent?: { benchmarks: boolean; at: string };
  /** a random id the anonymised record goes under, so an updated file replaces its earlier record */
  benchmarkId?: string;
  createdAt: string;
  updatedAt: string;
};

/** The owner file as the screens use it: the open valuation's purpose and answers sit alongside the business facts. */
export type Desk = OwnerFile & { purpose: Purpose | null; valuation: ValuationFile | null };
