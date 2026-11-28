import { describe, expect, test } from "bun:test";
import { chapters, nextStep, welcomeLine } from "./sarah";
import { SAMPLE_MODEL } from "./sample";
import type { Basics, Desk, Numbers } from "./types";

const basics: Basics = { businessName: "Okafor Woodworks", sector: "making", city: "Aba", years: "5-10", people: 6, salesBand: "2m-5m" };
const numbers: Numbers = {
  months: [3e6, 3.2e6, 3.1e6, 3.4e6, 3.3e6, 3.6e6],
  lastMonthCosts: 2.7e6,
  fixedCosts: 9e5,
  lastYearSales: 36e6,
  equipment: 6e6,
  stock: 2e6,
  cash: 5e5,
  owed: 1e6,
  records: "bank",
};
const fullModel = { ...SAMPLE_MODEL, channels: ["referrals"] };
const sellAnswers = { why: "new", handover: "short", transfers: ["equipment"] };
const valuation = (answers: Record<string, unknown> = {}) => ({ id: "v", purpose: "sell" as const, asOf: "2026-11-28", answers, createdAt: "", updatedAt: "" });
const allDocs = (["audited", "management", "trial", "ledger", "chart"] as const).map((kind) => ({ id: kind, kind, name: `${kind}.pdf`, size: 1, addedAt: "" }));

const f = (over: Partial<Desk> = {}): Pick<Desk, "purpose" | "basics" | "numbers" | "model" | "docs" | "valuation"> => ({
  valuation: null,
  purpose: "sell",
  basics: null,
  numbers: null,
  model: {},
  docs: [],
  ...over,
});

describe("Sarah's next step", () => {
  test("walks basics → numbers → model → this valuation → documents → report, one step at a time", () => {
    expect(nextStep(f()).key).toBe("basics");
    expect(nextStep(f({ basics })).key).toBe("numbers");
    expect(nextStep(f({ basics, numbers })).key).toBe("model");
    expect(nextStep(f({ basics, numbers, model: fullModel, valuation: valuation() })).key).toBe("valuation");
    expect(nextStep(f({ basics, numbers, model: fullModel, valuation: valuation(sellAnswers) })).key).toBe("docs");
    expect(nextStep(f({ basics, numbers, model: fullModel, valuation: valuation(sellAnswers), docs: allDocs })).key).toBe("report");
  });

  test("just curious: a short check-up, no chapter 04, no documents needed", () => {
    const light = { bigCustomer: "little", repeat: "most", withoutYou: "yes", supplier: "fine", edge: "Taste" } as const;
    expect(nextStep(f({ purpose: "curious", basics, numbers, model: light })).key).toBe("report");
    expect(chapters(f({ purpose: "curious", basics, numbers, model: light })).map((c) => c.key)).toEqual(["basics", "numbers", "model", "report"]);
  });

  test("a legal matter speaks to the other side and needs every document", () => {
    const s = nextStep(f({ purpose: "legal", basics, numbers, model: fullModel, valuation: { ...valuation({ matter: "dispute", asOf: "2026-06-30", parties: [{ name: "Ada", share: 50, putIn: 0 }] }), purpose: "legal" } }));
    expect(s.key).toBe("docs");
    expect(s.message).toContain("chart of accounts");
  });

  test("speaks to why they came", () => {
    expect(nextStep(f({ purpose: "loan" })).message).toContain("a lender");
    expect(nextStep(f({ purpose: "sell" })).message).toContain("a buyer");
    expect(welcomeLine("loan")).toContain("lender");
  });

  test("the first look message quotes the range", () => {
    expect(nextStep(f({ basics })).message).toMatch(/₦[\d.]+[Mk]?–/);
  });
});

describe("chapters", () => {
  test("the report stays locked until every chapter is done", () => {
    expect(chapters(f({ basics, numbers })).find((c) => c.key === "report")?.status).toBe("locked");
    expect(chapters(f({ basics, numbers, model: fullModel, valuation: valuation() })).find((c) => c.key === "report")?.status).toBe("locked");
    expect(chapters(f({ basics, numbers, model: fullModel, valuation: valuation(sellAnswers) })).find((c) => c.key === "report")?.status).toBe("done");
  });

  test("the numbers chapter says what documents back it", () => {
    const c = chapters(f({ basics, numbers })).find((x) => x.key === "numbers");
    expect(c?.detail).toContain("Not backed by documents yet");
  });
});
