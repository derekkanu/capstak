import type { Model } from "./types";

/* The check-up on how the business makes money, after the nine blocks of the Business Model Canvas and the
   strengths-and-weaknesses check in "Business Model Generation" (Osterwalder & Pigneur). Each answer is read as a
   strength, a weakness, or neither, in plain words. The weaknesses set the engine's specific-risk premium (the
   part of the return a buyer wants that belongs to this business alone, 0–10%); the strengths soften it. The report
   shows both as "What makes it worth more, and what holds it back". */

export type Finding = { key: string; title: string; why: string; weight: number };

export type Checkup = {
  strengths: Finding[];
  weaknesses: Finding[];
  /** 0–0.10, added to the return a buyer wants */
  specificRisk: number;
};

export function checkup(m: Model): Checkup {
  const strengths: Finding[] = [];
  const weaknesses: Finding[] = [];
  const good = (key: string, title: string, why: string, weight = 1) => strengths.push({ key, title, why, weight });
  const bad = (key: string, title: string, why: string, weight = 1) => weaknesses.push({ key, title, why, weight });

  // customers
  if (m.bigCustomer === "half") bad("bigCustomer", "One customer is half your sales", "Lose them and half the business goes with them.", 2);
  else if (m.bigCustomer === "quarter") bad("bigCustomer", "One customer is about a quarter of sales", "Worth spreading out, so no one customer can sink a month.");
  else if (m.bigCustomer === "little") good("bigCustomer", "No customer you can't afford to lose", "Sales are spread across many buyers.");
  if (m.whoBuys === "government") bad("whoBuys", "Most sales are to government", "Payments can be slow and contracts can end with a change of office.");
  else if (m.whoBuys === "mix") good("whoBuys", "Different kinds of customers", "Households and businesses rarely slow down at the same time.");

  // relationships: do they come back
  if (m.repeat === "most") good("repeat", "Customers come back", "Repeat sales are the easiest to count on.", 2);
  else if (m.repeat === "new") bad("repeat", "Mostly new customers each time", "Sales have to be won again every month.");

  // how they find you
  if (Array.isArray(m.channels)) {
    if (m.channels.length >= 3) good("channels", "Several ways for customers to find you", "Sales don't hang on one channel.");
    else if (m.channels.length === 1) bad("channels", "Customers find you one way only", "If that channel goes quiet, so do sales.", 0.5);
  }

  // what you offer, and how hard it is to copy
  if (m.priceRise === "stay") good("priceRise", "Customers would stay if prices went up", "They come for more than the price, which is what a buyer pays for.");
  else if (m.priceRise === "leave") bad("priceRise", "Customers would leave over a small price rise", "Winning on price alone is the easiest thing to lose.");
  if (m.copy === "easy") bad("copy", "Easy for a competitor to copy", "Money and a shop is all it would take, so margins can be squeezed.");
  else if (m.copy === "skills" || m.copy === "trust") good("copy", m.copy === "skills" ? "Hard-won skills a competitor would need" : "A name customers trust", "It takes years to copy, so what you earn is safer.");
  else if (m.copy === "licence") good("copy", "A licence or contract protects you", "Others can't simply start up next door. Check it transfers with the business.");

  // money in
  if (m.steady === "regular") good("steady", "Money comes in regularly", "Contracts, fees or standing orders: the most predictable sales there are.", 2);
  else if (m.steady === "oneoff") bad("steady", "Mostly one-off sales", "Each month starts from zero, so earnings are harder to count on.");
  if (m.streams === "many") good("streams", "Several ways money comes in", "One slow line doesn't sink the month.");
  else if (m.streams === "one") bad("streams", "One way money comes in", "If that one line slows, everything slows.", 0.5);

  // what it needs
  if (m.premises === "own") good("premises", "Owns its premises", "No landlord can move it on.");
  else if (m.premises === "short") bad("premises", "Short lease", "The location, and its customers, could be lost.");
  if (m.mustHave === "person") bad("mustHave", "Rests on one key person", "If they leave, what makes it work leaves too.");
  else if (m.mustHave === "licence") bad("mustHave", "Can't run without a licence", "A buyer will check it can be transferred or renewed.", 0.5);

  // key people
  if (m.withoutYou === "no") bad("withoutYou", "Depends on you", "If it stops without you, a buyer is buying a job, not a business.", 2);
  else if (m.withoutYou === "yes") good("withoutYou", "Runs without you", "A new owner can take over without losing the customers.", 2);
  if (m.keyStaff === "badly") bad("keyStaff", "Rests on one worker", "If your best worker left, sales would drop.");
  else if (m.keyStaff === "no") good("keyStaff", "The team isn't one person", "Losing a worker wouldn't hurt sales.");

  // who you rely on
  if (m.supplier === "badly") bad("supplier", "Relies on one supplier", "If they stop selling to you, the business stops.", 1.5);
  else if (m.supplier === "fine") good("supplier", "More than one supplier", "No supplier can stop the business.");

  const weak = weaknesses.reduce((t, f) => t + f.weight, 0);
  const strong = strengths.reduce((t, f) => t + f.weight, 0);
  // each point of weakness is 1%, each point of strength takes back half of one, held between 0 and 10%
  const specificRisk = Math.round(Math.min(0.1, Math.max(0, (weak - strong * 0.5) * 0.01)) * 1000) / 1000;
  return { strengths, weaknesses, specificRisk };
}
