import { SECTORS, type SectorKey } from "../quickEstimate";
import { naira } from "./format";
import { modelKeysFor } from "./purposes";
import type { Numbers, Party, Purpose } from "./types";

/* Every chapter's questions, one at a time, in the owner's words. Each has a plain "What do you mean?"
   explanation, and some get a one-line reaction from Sarah once answered. The finance meaning stays underneath:
   the engine reads the answers, the owner never sees the jargon. */

export type Choice = { value: string; label: string; hint?: string };

export type Question = {
  id: string;
  prompt: string;
  /** "What do you mean?" */
  help: string;
  kind: "text" | "choice" | "multi" | "money" | "number" | "percent" | "months" | "upload" | "confirm" | "date" | "parties";
  options?: Choice[];
  picks?: string[]; // quick picks under a text field
  placeholder?: string;
  optional?: boolean;
  /** for money questions: a one-tap answer of ₦0 ("No, we don't keep any") */
  none?: string;
  /** Sarah's one-line reaction to the answer, shown as the next question arrives */
  react?: (answer: unknown) => string | null;
  /** skipped when earlier answers already tell us (Sarah never asks what she can work out) */
  skip?: (ctx: { numbers: Numbers | null; answers: Record<string, unknown> }) => boolean;
};

export const BASICS: Question[] = [
  {
    id: "businessName",
    prompt: "What's your business called?",
    help: "The name customers know it by. It goes on your report.",
    kind: "text",
    placeholder: "Mama Nkechi's Kitchen",
    react: (a) => (a ? `${a}. Good name.` : null),
  },
  {
    id: "sector",
    prompt: "What does it do?",
    help: "Pick the closest. Each trade sells for a different amount, so this sets where we start.",
    kind: "choice",
    options: SECTORS.map((s) => ({ value: s.key, label: s.label })),
  },
  {
    id: "city",
    prompt: "Where is it?",
    help: "The town or city it trades in. Buyers pay differently in different places.",
    kind: "text",
    placeholder: "Enugu",
    picks: ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano", "Enugu"],
  },
  {
    id: "years",
    prompt: "How long has it been open?",
    help: "A longer track record makes your earnings easier for a buyer to believe.",
    kind: "choice",
    options: [
      { value: "lt1", label: "Under a year" },
      { value: "1-2", label: "1 to 2 years" },
      { value: "2-5", label: "2 to 5 years" },
      { value: "5-10", label: "5 to 10 years" },
      { value: "10+", label: "Over 10 years" },
    ],
    react: (a) => (a === "5-10" || a === "10+" ? "That's a solid track record. Buyers like that." : null),
  },
  {
    id: "people",
    prompt: "How many people work in it, including you?",
    help: "Everyone who works there regularly, full or part time.",
    kind: "number",
    placeholder: "9",
  },
  {
    id: "salesBand",
    prompt: "Roughly what comes in, in a normal month?",
    help: "All the money customers pay you in a month, before any costs. A rough idea is fine; we'll get exact in chapter 02.",
    kind: "choice",
    options: [
      { value: "lt500k", label: "Under ₦500k" },
      { value: "500k-2m", label: "₦500k to ₦2M" },
      { value: "2m-5m", label: "₦2M to ₦5M" },
      { value: "5m-20m", label: "₦5M to ₦20M" },
      { value: "gt20m", label: "Over ₦20M" },
    ],
    // once the six months are in, we work this out from them
    skip: ({ numbers }) => !!numbers,
  },
];

/** the rough sales band, worked out from the six months once they're in */
export function salesBandOf(months: number[]): "lt500k" | "500k-2m" | "2m-5m" | "5m-20m" | "gt20m" {
  const avg = months.length ? months.reduce((a, b) => a + b, 0) / months.length : 0;
  return avg < 500_000 ? "lt500k" : avg < 2e6 ? "500k-2m" : avg < 5e6 ? "2m-5m" : avg < 20e6 ? "5m-20m" : "gt20m";
}

export const NUMBERS: Question[] = [
  {
    id: "months",
    prompt: "Roughly what came in each of the last six months?",
    help: "Sales: all the money customers paid you that month, before any costs. Rough guesses are fine. If you don't know a month, put what a normal month looks like.",
    kind: "months",
  },
  {
    id: "stockBought",
    // worded for the trade (see forBusiness)
    prompt: "Last month, what did you spend on the stock you sell?",
    help: "What you paid for the goods, ingredients or materials that went into what you sold. A rough figure is fine.",
    kind: "money",
    placeholder: "600,000",
    none: "Nothing: we sell a service",
  },
  {
    id: "rent",
    prompt: "What does rent cost you a month?",
    help: "For the shop, office, workshop or stall. If you pay once a year, divide it by 12. Put 0 if you own the place.",
    kind: "money",
    placeholder: "150,000",
    none: "We don't pay rent",
  },
  {
    id: "wages",
    prompt: "What did you pay your staff last month?",
    help: "Wages and salaries for everyone who works for you. Don't count yourself: we ask about that next.",
    kind: "money",
    placeholder: "250,000",
    none: "No staff, it's just me",
  },
  {
    id: "otherCosts",
    prompt: "And everything else the business paid for last month?",
    help: "Power and the generator, fuel and transport, data and airtime, repairs, levies, packaging: any other cost of running the business.",
    kind: "money",
    placeholder: "200,000",
    none: "Nothing else",
  },
  {
    id: "takeHome",
    prompt: "What do you take home from the business in a normal month?",
    help: "What you take out for yourself, as pay or just from the till. A rough figure is fine.",
    kind: "money",
    placeholder: "300,000",
    optional: true,
  },
  {
    id: "check",
    prompt: "Here's what your numbers say. Does this look right?",
    help: "We've worked these out from what you told us, so you don't have to. If what was left for you last month looks wrong, type what you think it was.",
    kind: "confirm",
  },
  {
    id: "lastYearSales",
    prompt: "About how much came in during all of last year?",
    help: "A rough total is fine. It tells us whether you're growing faster than prices, and lets us use a second way of valuing you. Skip it if you really don't know.",
    kind: "money",
    optional: true,
    placeholder: "14,000,000",
  },
  {
    id: "equipment",
    prompt: "If you sold your equipment and fittings today, what would they fetch?",
    help: "Machines, freezers, vehicles, furniture, the generator: what someone would pay for them second-hand, not what you paid.",
    kind: "money",
    placeholder: "2,500,000",
  },
  {
    id: "stock",
    // worded for the trade picked in chapter 01 (see forBusiness): a service business has no shelves
    prompt: "What's the stock on your shelves worth?",
    help: "Goods or materials waiting to be sold or used, at what you paid for them.",
    kind: "money",
    placeholder: "1,100,000",
    none: "We don't keep any stock",
  },
  {
    id: "cash",
    prompt: "How much is in the business account right now?",
    help: "Cash at hand and in the bank that belongs to the business. It's added to what you'd keep after a sale.",
    kind: "money",
    placeholder: "300,000",
  },
  {
    id: "owed",
    prompt: "Does the business owe anyone money?",
    help: "Loans, money owed to suppliers, equipment on credit. Put 0 if not. It comes off what you'd keep, not off what the business is worth.",
    kind: "money",
    placeholder: "0",
    none: "No, we don't owe anything",
    react: (a) => (a === 0 ? "No debts. That's a clean file." : null),
  },
  {
    id: "records",
    prompt: "How do customers mostly pay you?",
    help: "Money that goes through a bank leaves a record a buyer can check, which makes your earnings worth more to them.",
    kind: "choice",
    options: [
      { value: "cash", label: "Mostly cash" },
      { value: "some", label: "A mix of cash and transfer" },
      { value: "bank", label: "Mostly transfer, POS or card" },
    ],
  },
  {
    id: "upload",
    prompt: "Do you have accounts from an accountant? Add them now.",
    help: "Audited accounts, management accounts, a trial balance, the general ledger or a chart of accounts: whatever you have. They back up the numbers you just gave, which makes us surer of your value. No accountant? Skip this: we can draft simple management accounts from your answers on the Documents page.",
    kind: "upload",
    optional: true,
  },
];

export const MODEL: Question[] = [
  {
    id: "whoBuys",
    prompt: "Who mostly buys from you?",
    help: "Different customers pay, and stay, in different ways. A buyer wants to know whose money keeps the business going.",
    kind: "choice",
    options: [
      { value: "people", label: "People and households" },
      { value: "businesses", label: "Other businesses" },
      { value: "government", label: "Government" },
      { value: "mix", label: "A real mix" },
    ],
  },
  {
    id: "steady",
    prompt: "Is your money mostly regular, or one-off sales?",
    help: "Regular means it comes again without you winning it each time: school fees, contracts, standing orders, monthly clients.",
    kind: "choice",
    options: [
      { value: "regular", label: "Mostly regular", hint: "Fees, contracts, standing orders" },
      { value: "mix", label: "A mix of both" },
      { value: "oneoff", label: "Mostly one-off sales" },
    ],
    react: (a) => (a === "regular" ? "Regular money is the kind a buyer trusts most." : null),
  },
  {
    id: "priceRise",
    prompt: "If you put your prices up a little, would most customers stay?",
    help: "Say by ₦10 on every ₦100. If they'd stay, they come for more than the price, and that's worth paying for.",
    kind: "choice",
    options: [
      { value: "stay", label: "Yes, most would stay" },
      { value: "some", label: "Some would go" },
      { value: "leave", label: "Most would go elsewhere" },
    ],
  },
  {
    id: "keyStaff",
    prompt: "If your best worker left, would sales drop?",
    help: "Not you: the person on your team customers ask for, or who knows how everything works.",
    kind: "choice",
    options: [
      { value: "no", label: "No, others can do it" },
      { value: "while", label: "For a little while" },
      { value: "badly", label: "Yes, badly" },
    ],
  },
  {
    id: "copy",
    prompt: "What would a competitor need to copy you?",
    help: "If someone opened next door tomorrow, what would they need to take your customers? The harder it is, the safer what you earn.",
    kind: "choice",
    options: [
      { value: "easy", label: "Just money and a shop" },
      { value: "skills", label: "Skills that take years" },
      { value: "licence", label: "A licence or contract we hold" },
      { value: "trust", label: "Our name and customers' trust" },
    ],
  },
  {
    id: "bigCustomer",
    prompt: "If your biggest customer stopped buying tomorrow, how much would you lose?",
    help: "A buyer worries when one customer is a big part of your sales: lose them and the business shrinks overnight.",
    kind: "choice",
    options: [
      { value: "little", label: "Very little", hint: "No one customer matters that much" },
      { value: "quarter", label: "About a quarter" },
      { value: "half", label: "Half or more" },
    ],
  },
  {
    id: "repeat",
    prompt: "Do the same customers come back?",
    help: "Customers who come back every week or month are the sales a buyer can count on.",
    kind: "choice",
    options: [
      { value: "most", label: "Most come back regularly" },
      { value: "some", label: "Some do" },
      { value: "new", label: "Mostly new each time" },
    ],
    react: (a) => (a === "most" ? "That's worth a lot. Repeat customers are the steadiest sales there are." : null),
  },
  {
    id: "supplier",
    prompt: "If your main supplier stopped selling to you, would you be in trouble?",
    help: "If one supplier can stop your business, a buyer counts that as a risk.",
    kind: "choice",
    options: [
      { value: "fine", label: "No, I have others" },
      { value: "while", label: "For a little while" },
      { value: "badly", label: "Yes, badly" },
    ],
  },
  {
    id: "withoutYou",
    prompt: "Could the business run for a month without you?",
    help: "If it stops when you stop, a buyer is buying a job, not a business. This is one of the biggest things that moves your value.",
    kind: "choice",
    options: [
      { value: "yes", label: "Yes, it would be fine" },
      { value: "partly", label: "Partly, with some calls" },
      { value: "no", label: "No, it needs me" },
    ],
  },
  {
    id: "edge",
    prompt: "Why do customers buy from you and not the shop next door?",
    help: "In your own words. It goes into your report as the story of your business.",
    kind: "text",
    placeholder: "Our jollof, and we deliver to offices on time",
  },
  {
    id: "channels",
    prompt: "How do people find you and pay you?",
    help: "Pick all that apply. More ways in means sales don't hang on one channel.",
    kind: "multi",
    options: [
      { value: "walk-in", label: "They walk in" },
      { value: "whatsapp", label: "WhatsApp" },
      { value: "instagram", label: "Instagram or TikTok" },
      { value: "referrals", label: "Word of mouth" },
      { value: "contracts", label: "Contracts or orders" },
      { value: "online", label: "A website or app" },
    ],
  },
  {
    id: "streams",
    prompt: "How many different ways does money come in?",
    help: "For example a restaurant might sell meals, cater events and sell drinks: three ways.",
    kind: "choice",
    options: [
      { value: "one", label: "One main way" },
      { value: "few", label: "Two or three" },
      { value: "many", label: "More than three" },
    ],
  },
  {
    id: "mustHave",
    prompt: "What could the business not run without?",
    help: "The one thing that, if it went, would stop you. A buyer wants to know it comes with the business.",
    kind: "choice",
    options: [
      { value: "location", label: "Its location" },
      { value: "equipment", label: "Its equipment" },
      { value: "licence", label: "A licence or permit" },
      { value: "person", label: "One key person" },
      { value: "nothing", label: "Nothing in particular" },
    ],
  },
  {
    id: "premises",
    prompt: "Do you own or rent where the business runs?",
    help: "A long lease or owned premises means the business, and its customers, can stay where they are.",
    kind: "choice",
    options: [
      { value: "own", label: "We own it" },
      { value: "long", label: "Rent, with 2+ years left" },
      { value: "short", label: "Rent, with less than 2 years" },
      { value: "none", label: "No fixed place" },
    ],
  },
];

/* What "stock" means in each trade. Trades that don't usually hold stock are asked about supplies instead, and can
   answer "none" in one tap. */
const STOCK: Record<SectorKey, { prompt: string; help: string; none: string }> = {
  food: {
    prompt: "What are the ingredients and drinks you have in worth?",
    help: "Food, drinks, packaging: what you've bought and not yet used or sold, at what you paid for it.",
    none: "We don't keep any",
  },
  trade: {
    prompt: "What are the goods on your shelves worth?",
    help: "Everything waiting to be sold, in the shop and the store room, at what you paid for it.",
    none: "We don't keep any stock",
  },
  beauty: {
    prompt: "What are the products and fabric you have in worth?",
    help: "Products for sale or use on customers, fabric and materials, at what you paid for them.",
    none: "We don't keep any",
  },
  services: {
    prompt: "Do you keep any supplies or materials?",
    help: "Things you buy to do the work and haven't used yet: parts, materials, consumables. Most service businesses keep little or none.",
    none: "No, we don't keep any",
  },
  health: {
    prompt: "What are the medicines and supplies you have in worth?",
    help: "Everything waiting to be sold or used, at what you paid for it. Leave out anything expired.",
    none: "We don't keep any stock",
  },
  education: {
    prompt: "Do you keep any books, uniforms or supplies for sale?",
    help: "Things you sell to pupils or parents and haven't sold yet, at what you paid for them.",
    none: "No, we don't keep any",
  },
  construction: {
    prompt: "What are the building materials you have on hand worth?",
    help: "Cement, rods, tiles, timber: anything bought and not yet used on a job, at what you paid for it.",
    none: "We don't keep any",
  },
  logistics: {
    prompt: "Do you keep any spare parts, tyres or fuel in stock?",
    help: "Things bought for the vehicles and not yet used, at what you paid for them.",
    none: "No, we don't keep any",
  },
  making: {
    prompt: "What are your materials and finished goods worth?",
    help: "Raw materials, work in progress and finished goods not yet sold, at what they cost you.",
    none: "We don't keep any",
  },
  tech: {
    prompt: "Do you keep any devices or hardware for sale?",
    help: "Hardware or devices you've bought to sell or install and haven't yet. Most software businesses keep none.",
    none: "No, we don't keep any",
  },
};

/* What "stock you sell" is called in each trade, for last month's spend on it. */
const BOUGHT: Record<SectorKey, string> = {
  food: "Last month, what did you spend on ingredients and drinks?",
  trade: "Last month, what did you spend on goods to sell?",
  beauty: "Last month, what did you spend on products, fabric and materials?",
  services: "Last month, what did you spend on parts or materials for jobs?",
  health: "Last month, what did you spend on medicines and stock?",
  education: "Last month, what did you spend on books, uniforms or materials?",
  construction: "Last month, what did you spend on building materials for jobs?",
  logistics: "Last month, what did you spend on fuel, tyres and parts?",
  making: "Last month, what did you spend on raw materials?",
  tech: "Last month, what did you spend on devices or hardware you resold?",
};

/** a question as this owner should see it: some are worded for their trade */
export function forBusiness(q: Question, basics: { sector: SectorKey } | null): Question {
  if (q.id === "stock" && basics) return { ...q, ...STOCK[basics.sector] };
  if (q.id === "stockBought" && basics) return { ...q, prompt: BOUGHT[basics.sector] };
  return q;
}

// ---------- chapter 04: about this valuation, one set of questions per purpose ----------

const LOAN: Question[] = [
  {
    id: "borrow",
    prompt: "How much do you want to borrow?",
    help: "Roughly. We'll show whether what the business earns could repay it, the way a lender will look at it.",
    kind: "money",
    placeholder: "5,000,000",
  },
  {
    id: "repaying",
    prompt: "What does the business pay each month on loans it has now?",
    help: "Repayments on any loan, overdraft or equipment bought on credit. A lender counts these before a new loan.",
    kind: "money",
    placeholder: "0",
    none: "Nothing, we have no loans",
  },
  {
    id: "security",
    prompt: "What could you offer a lender as security?",
    help: "Something the lender could take if the loan wasn't repaid. Pick all that apply.",
    kind: "multi",
    options: [
      { value: "equipment", label: "Equipment or vehicles" },
      { value: "stock", label: "Stock" },
      { value: "property", label: "Land or a building" },
      { value: "guarantor", label: "A guarantor" },
      { value: "none", label: "Nothing yet" },
    ],
  },
];

const INVEST: Question[] = [
  {
    id: "owners",
    prompt: "Who owns the business now?",
    help: "Whoever would have to agree before someone new buys in.",
    kind: "choice",
    options: [
      { value: "me", label: "Just me" },
      { value: "partners", label: "Me and partners" },
      { value: "family", label: "My family" },
    ],
  },
  {
    id: "amount",
    prompt: "How much would they put in?",
    help: "If you've talked about an amount. Skip it if not: we'll still show what a share is worth.",
    kind: "money",
    optional: true,
    placeholder: "3,000,000",
  },
  {
    id: "share",
    prompt: "What share of the business are you offering?",
    help: "As a percentage. If you're not sure yet, put what you'd be comfortable with; you can change it.",
    kind: "percent",
    placeholder: "20",
  },
  {
    id: "use",
    prompt: "What would the money be for?",
    help: "Investors want to know how their money grows the business.",
    kind: "choice",
    options: [
      { value: "stock", label: "More stock" },
      { value: "equipment", label: "Equipment" },
      { value: "branch", label: "A new branch" },
      { value: "marketing", label: "Finding more customers" },
      { value: "debts", label: "Paying off debts" },
    ],
  },
];

const SELL: Question[] = [
  {
    id: "why",
    prompt: "Why are you selling?",
    help: "Every buyer asks. A clear, honest reason makes them trust the rest of the file.",
    kind: "choice",
    options: [
      { value: "retire", label: "To retire or rest" },
      { value: "move", label: "Moving away" },
      { value: "new", label: "To start something new" },
      { value: "money", label: "I need the money" },
      { value: "other", label: "Another reason" },
    ],
  },
  {
    id: "handover",
    prompt: "Would you stay on for a while to hand over?",
    help: "Introducing the new owner to customers and suppliers keeps them. Buyers pay more when you do.",
    kind: "choice",
    options: [
      { value: "none", label: "No" },
      { value: "short", label: "For 1 to 3 months" },
      { value: "long", label: "For 6 months or more" },
    ],
  },
  {
    id: "transfers",
    prompt: "What goes with the business when you sell?",
    help: "Pick everything a buyer would get. What's not on the list isn't in the price.",
    kind: "multi",
    options: [
      { value: "equipment", label: "Equipment" },
      { value: "stock", label: "Stock" },
      { value: "customers", label: "Customer list and contacts" },
      { value: "name", label: "The name and social pages" },
      { value: "staff", label: "The staff" },
      { value: "lease", label: "The lease or premises" },
    ],
  },
];

const LEGAL: Question[] = [
  {
    id: "matter",
    prompt: "What's the legal matter about?",
    help: "It sets what the value has to stand up to. Everything you add stays private until you choose to share it.",
    kind: "choice",
    options: [
      { value: "dispute", label: "A partner dispute or a partner leaving" },
      { value: "merger", label: "A merger with another business" },
      { value: "buyout", label: "Buying a partner out" },
      { value: "divorce", label: "A divorce or family matter" },
      { value: "other", label: "Something else" },
    ],
  },
  {
    id: "asOf",
    prompt: "What date should the value be as of?",
    help: "Courts and agreements value a business on a set date: the day a partner left, the merger date, the date of separation. If you're not sure, ask your lawyer; today is fine for now.",
    kind: "date",
  },
  {
    id: "parties",
    prompt: "Who owns what, and what did each put in?",
    help: "Everyone with a share: their name, their share, and the money they put in. Rough is fine; your lawyer will check it.",
    kind: "parties",
  },
  {
    id: "beyondMoney",
    prompt: "Did anyone put in more than money?",
    help: "Clients they brought, a building, years of unpaid work. It often matters in a dispute, so write it down here.",
    kind: "text",
    optional: true,
    placeholder: "Ada brought our two biggest clients",
  },
];

const OTHER: Question[] = [
  {
    id: "for",
    prompt: "What's the valuation for?",
    help: "So the report is written for whoever reads it.",
    kind: "choice",
    options: [
      { value: "insurance", label: "Insurance" },
      { value: "family", label: "A family matter or a will" },
      { value: "planning", label: "Planning ahead" },
      { value: "tax", label: "Tax" },
      { value: "other", label: "Something else" },
    ],
  },
];

export const VALUATION_QUESTIONS: Record<Purpose, Question[]> = { curious: [], loan: LOAN, invest: INVEST, sell: SELL, legal: LEGAL, other: OTHER };

const MODEL_BY_ID = Object.fromEntries(MODEL.map((q) => [q.id, q]));

/** the check-up questions this valuation asks, in order: light for curiosity, full for a sale, an investor or a legal matter */
export const modelFor = (p: Purpose | null) => modelKeysFor(p).map((k) => MODEL_BY_ID[k]);

export const CHAPTERS = {
  basics: { no: "01", title: "About your business", questions: BASICS },
  numbers: { no: "02", title: "Your sales and costs", questions: NUMBERS },
  model: { no: "03", title: "How you make money", questions: MODEL },
  valuation: { no: "04", title: "About this valuation", questions: [] as Question[] },
} as const;

export type ChapterKey = keyof typeof CHAPTERS;

/** a chapter's questions for this valuation */
export function questionsFor(key: ChapterKey, p: Purpose | null): Question[] {
  if (key === "model") return modelFor(p);
  if (key === "valuation") return p ? VALUATION_QUESTIONS[p] : [];
  return CHAPTERS[key].questions;
}

/** chapter 04 is done when every question it needs has an answer */
export function valuationAnswered(p: Purpose | null, answers: Record<string, unknown>) {
  return (p ? VALUATION_QUESTIONS[p] : []).filter((q) => !q.optional).every((q) => {
    const a = answers[q.id];
    if (q.kind === "parties") return Array.isArray(a) && (a as Party[]).some((x) => x.name && x.share > 0);
    if (q.kind === "multi") return Array.isArray(a) && a.length > 0;
    return a !== undefined && a !== null && a !== "";
  });
}

/** readable answer, for review lists */
export function showAnswer(q: Question, a: unknown): string {
  if (a === undefined || a === null || a === "") return "Skipped";
  if (q.kind === "money") return naira(Number(a));
  if (q.kind === "percent") return `${a}%`;
  if (q.kind === "parties") return (a as Party[]).map((p) => `${p.name} ${p.share}%`).join(", ");
  if (q.kind === "months") return (a as number[]).map(naira).join(" · ");
  if (q.kind === "choice") return q.options?.find((o) => o.value === a)?.label ?? String(a);
  if (q.kind === "multi") return (a as string[]).map((v) => q.options?.find((o) => o.value === v)?.label ?? v).join(", ");
  return String(a);
}
