import type { Basics, Doc, Model, Numbers, Purpose } from "./types";

/* A complete example file, for previewing the dashboard and report with everything provided (testing only). */

export const SAMPLE_BASICS: Basics = {
  businessName: "Mama Nkechi's Kitchen",
  sector: "food",
  city: "Enugu",
  years: "5-10",
  people: 9,
  salesBand: "500k-2m",
};

export const SAMPLE_NUMBERS: Numbers = {
  months: [1_300_000, 1_400_000, 1_500_000, 1_400_000, 1_500_000, 1_650_000],
  stockBought: 650_000,
  rent: 150_000,
  wages: 250_000,
  otherCosts: 150_000,
  takeHome: 300_000,
  lastMonthCosts: 1_200_000,
  fixedCosts: 400_000,
  lastYearSales: 14_500_000,
  equipment: 2_500_000,
  stock: 1_100_000,
  cash: 300_000,
  owed: 600_000,
  records: "bank",
};

export const SAMPLE_MODEL: Model = {
  bigCustomer: "quarter",
  repeat: "most",
  supplier: "fine",
  withoutYou: "partly",
  edge: "Our jollof, and we deliver to offices on time",
  channels: ["walk-in", "whatsapp", "contracts"],
  streams: "few",
  mustHave: "location",
  premises: "long",
  whoBuys: "mix",
  steady: "mix",
  priceRise: "some",
  keyStaff: "while",
  copy: "trust",
};

/** chapter 04's answers for each purpose, for the "All provided" preview */
export const SAMPLE_ANSWERS: Record<Purpose, Record<string, unknown>> = {
  curious: {},
  loan: { borrow: 4_000_000, repaying: 0, security: ["equipment", "stock"] },
  invest: { owners: "me", amount: 3_000_000, share: 20, use: "branch" },
  sell: { why: "new", handover: "short", transfers: ["equipment", "stock", "customers", "name", "staff", "lease"] },
  legal: {
    matter: "dispute",
    parties: [
      { name: "Nkechi", share: 60, putIn: 2_000_000 },
      { name: "Chidi", share: 40, putIn: 1_500_000 },
    ],
    beyondMoney: "Nkechi's recipes; Chidi brought the office catering contracts",
  },
  other: { for: "planning" },
};

export function sampleDocs(now = new Date().toISOString()): Doc[] {
  return [
    { id: "s1", kind: "audited", name: "Audited accounts 2025.pdf", size: 812_000, addedAt: now },
    { id: "s2", kind: "management", name: "Management accounts Jun–Nov.xlsx", size: 96_000, addedAt: now },
    { id: "s3", kind: "trial", name: "Trial balance 30 Nov.xlsx", size: 41_000, addedAt: now },
    { id: "s4", kind: "ledger", name: "General ledger 2025.xlsx", size: 1_200_000, addedAt: now },
    { id: "s5", kind: "chart", name: "Chart of accounts.pdf", size: 52_000, addedAt: now },
    { id: "s6", kind: "bank", name: "Bank statement Jun–Nov.pdf", size: 412_000, addedAt: now },
    { id: "s7", kind: "pos", name: "POS slips October.jpg", size: 1_800_000, addedAt: now },
  ];
}
