import { describe, expect, test } from "bun:test";
import { boosts, confidenceOf, costsFromParts, differsNotably, figures, firstLook, forPurpose, missingDocs, monthly, nice, trendOf, valuate } from "./engine";
import { checkup } from "./checkup";
import { SAMPLE_MODEL } from "./sample";
import { migrateFile } from "./store";
import type { Basics, Doc, Numbers, OwnerFile } from "./types";

const basics: Basics = { businessName: "Mama Nkechi's Kitchen", sector: "food", city: "Enugu", years: "5-10", people: 9, salesBand: "500k-2m" };

const numbers: Numbers = {
  months: [1_300_000, 1_400_000, 1_500_000, 1_400_000, 1_600_000, 1_500_000],
  lastMonthCosts: 1_150_000,
  fixedCosts: 400_000,
  lastYearSales: 14_000_000,
  equipment: 2_500_000,
  stock: 1_100_000,
  cash: 300_000,
  owed: 600_000,
  records: "some",
};

const file = (over: Partial<OwnerFile> & { purpose?: OwnerFile["valuations"][number]["purpose"] } = {}) => ({ basics, numbers, model: {}, docs: [] as Doc[], ...over });
const doc = (kind: Doc["kind"], drafted = false): Doc => ({ id: kind, kind, name: `${kind}.pdf`, size: 1, addedAt: "", drafted });

describe("first look", () => {
  test("is a wide range from the trade and rough sales", () => {
    const r = firstLook(basics);
    expect(r.low).toBeLessThan(r.mid);
    expect(r.high).toBeGreaterThan(r.mid);
    expect(r.high / r.low).toBeGreaterThan(2.5);
  });

  test("a new business looks smaller than an established one", () => {
    expect(firstLook({ ...basics, years: "lt1" }).mid).toBeLessThan(firstLook(basics).mid);
  });
});

describe("monthly picture", () => {
  test("rebuilds each month's costs from last month's: fixed part stays, the rest moves with sales", () => {
    const m = monthly(numbers);
    expect(m.costs[5]).toBe(1_150_000);
    expect(m.costs[0]).toBeLessThan(m.costs[4]);
    expect(m.left[5]).toBe(350_000);
  });

  test("fixed costs never exceed last month's total", () => {
    const m = monthly({ ...numbers, fixedCosts: 5_000_000 });
    expect(m.costs[5]).toBe(1_150_000);
  });
});

describe("trend", () => {
  test("flat sales against last year (after inflation) read as keeping up or shrinking, not growing", () => {
    expect(trendOf({ ...numbers, months: Array(6).fill(1_000_000), lastYearSales: 12_000_000 })).not.toBe("growing");
  });
  test("a clear rise reads as growing", () => {
    expect(trendOf({ ...numbers, months: [1e6, 1e6, 1e6, 1.4e6, 1.5e6, 1.5e6], lastYearSales: null })).toBe("growing");
  });
});

describe("full valuation", () => {
  test("needs the basics; gives a first look before the numbers", () => {
    expect(valuate({ basics: null, numbers: null, model: {}, docs: [] }).stage).toBe("none");
    expect(valuate(file({ numbers: null })).stage).toBe("first-look");
  });

  test("same answers, same result", () => {
    expect(valuate(file())).toEqual(valuate(file()));
  });

  test("uses all three methods for an established business with last year's sales", () => {
    const v = valuate(file());
    if (v.stage !== "full") throw new Error("expected full");
    expect(v.methods.filter((m) => m.used).map((m) => m.key)).toEqual(["comparison", "income", "assets"]);
    expect(v.low).toBeLessThan(v.mid);
    expect(v.discountRate).toBeGreaterThan(0.3);
  });

  test("leaves the income method out without last year's sales", () => {
    const v = valuate(file({ numbers: { ...numbers, lastYearSales: null } }));
    if (v.stage !== "full") throw new Error("expected full");
    expect(v.methods.find((m) => m.key === "income")?.used).toBe(false);
  });

  test("never values the business below what it owns", () => {
    const v = valuate(file({ numbers: { ...numbers, lastMonthCosts: 1_500_000, equipment: 20_000_000 } }));
    if (v.stage !== "full") throw new Error("expected full");
    expect(v.mid).toBeGreaterThanOrEqual(nice(20_000_000 + 1_100_000 * 0.8) * 0.99);
  });

  test("risky answers lower the value, steady ones raise it", () => {
    const risky = valuate(file({ model: { withoutYou: "no", bigCustomer: "half", supplier: "badly" } }));
    const steady = valuate(file({ model: { withoutYou: "yes", repeat: "most", bigCustomer: "little" } }));
    if (risky.stage !== "full" || steady.stage !== "full") throw new Error("expected full");
    expect(risky.mid).toBeLessThan(steady.mid);
  });

  test("after debts adds cash and takes off what's owed", () => {
    const v = valuate(file());
    if (v.stage !== "full") throw new Error("expected full");
    expect(v.afterDebts).toBe(nice(v.mid + 300_000 - 600_000));
  });
});

describe("how sure we are", () => {
  test("rises as the file fills and documents back it up, and narrows the range", () => {
    const thin = file({ numbers: { ...numbers, records: "cash", lastYearSales: null } });
    const full = file({
      model: { withoutYou: "yes", repeat: "most", bigCustomer: "little", supplier: "fine", edge: "Taste", channels: ["walk-in"], streams: "few", mustHave: "location", premises: "long" },
      numbers: { ...numbers, records: "bank" },
      docs: [
        { id: "1", kind: "audited", name: "accounts.pdf", size: 1, addedAt: "" },
        { id: "2", kind: "management", name: "management.xlsx", size: 1, addedAt: "" },
      ],
    });
    expect(confidenceOf(thin)).toBeLessThan(confidenceOf(full));
    expect(confidenceOf(full)).toBeGreaterThanOrEqual(80);
    const a = valuate(thin);
    const b = valuate(full);
    if (a.stage !== "full" || b.stage !== "full") throw new Error("expected full");
    expect((b.high - b.low) / b.mid).toBeLessThan((a.high - a.low) / a.mid);
  });

  test("suggests the biggest gain first, and stops suggesting what's done", () => {
    const list = boosts(file({ numbers: null }));
    expect(list[0].key).toBe("numbers");
    expect(boosts(file()).some((x) => x.key === "numbers")).toBe(false);
  });
});

describe("our estimates count as rough", () => {
  test("estimated costs don't raise how sure we are like the owner's own figures", () => {
    const own = confidenceOf(file());
    const est = confidenceOf(file({ numbers: { ...numbers, estimated: ["lastMonthCosts", "fixedCosts"] } }));
    expect(est).toBe(own - 12);
  });

  test("an estimated last year's sales is treated as not given: no income method, no credit", () => {
    const v = valuate(file({ numbers: { ...numbers, estimated: ["lastYearSales"] } }));
    if (v.stage !== "full") throw new Error("expected full");
    expect(v.methods.find((m) => m.key === "income")?.used).toBe(false);
    expect(confidenceOf(file({ numbers: { ...numbers, estimated: ["lastYearSales"] } }))).toBe(confidenceOf(file()) - 8);
  });

  test("suggests checking estimated costs against records", () => {
    const b = boosts(file({ numbers: { ...numbers, estimated: ["lastMonthCosts"] } }));
    expect(b.find((x) => x.key === "costs")?.gain).toBe(6);
    expect(boosts(file()).some((x) => x.key === "costs")).toBe(false);
  });
});

describe("ask, then calculate", () => {
  const parts = { months: numbers.months, stockBought: 600_000, rent: 150_000, wages: 250_000, otherCosts: 150_000 };

  test("costs and the part that stays the same are added up from what the owner knows", () => {
    expect(costsFromParts(parts)).toEqual({ lastMonthCosts: 1_150_000, fixedCosts: 400_000 });
  });

  test("the owner's own 'what was left' sets the costs when they choose it", () => {
    expect(costsFromParts({ ...parts, ownLeft: 200_000 }).lastMonthCosts).toBe(1_300_000);
  });

  test("gross and net profit, their margins, and what's left after paying yourself", () => {
    const f = figures({ ...numbers, ...parts, ...costsFromParts(parts), takeHome: 400_000 });
    expect(f.grossProfit).toBe(900_000);
    expect(f.grossMargin).toBeCloseTo(0.6);
    expect(f.left).toBe(350_000);
    expect(f.netMargin).toBeCloseTo(350 / 1500);
    expect(f.afterPay).toBe(-50_000);
  });

  test("old files without the cost parts still give what's left, and no gross profit", () => {
    const f = figures(numbers);
    expect(f.grossProfit).toBeNull();
    expect(f.left).toBe(350_000);
  });

  test("only a notable gap is worth asking about", () => {
    expect(differsNotably(350_000, 340_000)).toBe(false);
    expect(differsNotably(350_000, 200_000)).toBe(true);
    expect(differsNotably(40_000, 70_000)).toBe(false); // under ₦50k apart
  });
});

describe("what the valuation is for", () => {
  test("documents needed: none to be curious, two for a loan, all five to sell or for a legal matter", () => {
    expect(missingDocs({ purpose: "curious", docs: [] })).toEqual([]);
    expect(missingDocs({ purpose: "loan", docs: [] })).toEqual(["audited", "management"]);
    expect(missingDocs({ purpose: "legal", docs: [] })).toHaveLength(5);
    expect(missingDocs({ purpose: "sell", docs: [doc("audited"), doc("management", true), doc("trial"), doc("ledger"), doc("chart")] })).toEqual([]);
  });

  test("management accounts we drafted count, for half of an accountant's", () => {
    const drafted = confidenceOf(file({ docs: [doc("management", true)] }));
    const real = confidenceOf(file({ docs: [doc("management")] }));
    const none = confidenceOf(file());
    expect(drafted).toBeGreaterThan(none);
    expect(real - none).toBe(6);
    expect(drafted - none).toBe(3);
  });

  test("weights change with the purpose: a lender leans more on what it owns", () => {
    const sell = valuate(file({ purpose: "sell" }));
    const loan = valuate(file({ purpose: "loan" }));
    if (sell.stage !== "full" || loan.stage !== "full") throw new Error("expected full");
    const share = (v: typeof sell) => {
      const t = v.methods.reduce((a, m) => a + m.weight, 0);
      return v.methods.find((m) => m.key === "assets")!.weight / t;
    };
    expect(share(loan)).toBeGreaterThan(share(sell));
  });

  test("curiosity stays a rough range however much is backed up", () => {
    const docs = ["audited", "management", "trial", "ledger", "chart"].map((k) => doc(k as Doc["kind"]));
    const model = { ...SAMPLE_MODEL };
    const curious = valuate(file({ purpose: "curious", docs, model }));
    const sell = valuate(file({ purpose: "sell", docs, model }));
    if (curious.stage !== "full" || sell.stage !== "full") throw new Error("expected full");
    expect((curious.high - curious.low) / curious.mid).toBeGreaterThan((sell.high - sell.low) / sell.mid);
  });

  test("a loan shows what it can safely repay; a legal matter each owner's part", () => {
    const loanFile = { ...file({ purpose: "loan" }), valuation: { id: "a", purpose: "loan" as const, asOf: "2026-11-28", answers: { borrow: 2_000_000, repaying: 50_000, security: ["equipment"] }, createdAt: "", updatedAt: "" } };
    const loan = forPurpose(loanFile, valuate(loanFile));
    if (loan.kind !== "loan") throw new Error("expected loan");
    expect(loan.safeRepayment).toBeGreaterThan(0);
    expect(loan.security).toBe(nice(2_500_000 * 0.6));
    const legalFile = {
      ...file({ purpose: "legal" }),
      valuation: { id: "b", purpose: "legal" as const, asOf: "2026-06-30", answers: { parties: [{ name: "Ada", share: 60, putIn: 0 }, { name: "Obi", share: 40, putIn: 0 }] }, createdAt: "", updatedAt: "" },
    };
    const v = valuate(legalFile);
    const legal = forPurpose(legalFile, v);
    if (legal.kind !== "legal" || v.stage !== "full") throw new Error("expected legal");
    expect(legal.asOf).toBe("2026-06-30");
    expect(legal.parties[0].mid).toBe(nice(v.mid * 0.6));
  });
});

describe("the check-up", () => {
  test("weaknesses raise the specific risk, strengths soften it, held between 0 and 10%", () => {
    const weak = checkup({ withoutYou: "no", bigCustomer: "half", supplier: "badly", steady: "oneoff", copy: "easy" });
    const strong = checkup({ withoutYou: "yes", repeat: "most", steady: "regular", copy: "trust", bigCustomer: "little" });
    expect(weak.specificRisk).toBeGreaterThan(strong.specificRisk);
    expect(weak.specificRisk).toBeLessThanOrEqual(0.1);
    expect(strong.specificRisk).toBe(0);
    expect(weak.weaknesses.map((w) => w.key)).toContain("copy");
  });
});

describe("files from before many valuations", () => {
  test("the old purpose becomes the first valuation, and nothing else is lost", () => {
    const old = { name: "Ada", email: "a@b.c", purpose: "loan", basics, numbers, model: { repeat: "most" }, docs: [doc("bank")], createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-20T00:00:00Z" };
    const f = migrateFile(old as unknown as OwnerFile);
    expect(f.valuations).toHaveLength(1);
    expect(f.valuations[0].purpose).toBe("loan");
    expect(f.active).toBe(f.valuations[0].id);
    expect(f.numbers).toEqual(numbers);
    expect(f.docs).toHaveLength(1);
    expect("purpose" in f).toBe(false);
    expect(migrateFile(f)).toBe(f);
  });
});
