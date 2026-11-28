# Question audit

Every question Capstack asks an owner, checked against one rule (Derek, Nov 2026): **Sarah asks only for facts
an owner knows, and calculates the finance terms herself**, then shows each one with its plain name so the owner can
confirm or correct it. "No finance background needed."

Marks: **Keep** (a fact the owner knows), **Reword** (right fact, wrong words), **Calculate instead** (we can work
it out from other answers, so we stop asking it), **Split** (the owner can't answer it as one number, but can
answer its parts).

Audited 28 Nov 2026 against `app/lib/capstack/questions.ts`, `suggest.ts`, `AnswerInputs.tsx`, the sign-up
purpose step (`app/start/page.tsx`) and the chapter page (`app/app/file/[chapter]/page.tsx`).

## Sign-up

| Question | Mark | Why |
|---|---|---|
| First name, email | Keep | Facts. |
| "What brings you to Capstack?" (purpose) | Keep, moved | Now asked per valuation: "What's this valuation for?" One owner can have several (a loan now, a sale later). Adds "For a legal matter". |
| Share my figures for benchmarks | Keep | A choice, not a figure. |

## Chapter 01: About your business (shared by every valuation)

| Question | Mark | Why |
|---|---|---|
| What's your business called? | Keep | |
| What does it do? | Keep | |
| Where is it? | Keep | |
| How long has it been open? | Keep | |
| How many people work in it, including you? | Keep | |
| Roughly what comes in, in a normal month? (sales band) | **Calculate instead, once the months are in** | Needed for the first look before chapter 02. After that it's the average of the six months, so reopening chapter 01 skips it and the band is kept in step with the months. |

## Chapter 02: Your sales and costs (shared)

| Question (before) | Mark | Why / now |
|---|---|---|
| What came in each of the last six months? | Keep | The owner knows sales. |
| "And what went out last month?" (all costs) | **Split** | Owners don't hold one total; they know their bills. Now four questions: **what you spent on stock or ingredients** (worded for the trade), **rent**, **wages** (not counting you), **everything else** (power, fuel, data, repairs). The total is calculated. |
| "Of that, how much stays the same in a slow month?" (fixed costs) | **Calculate instead** | Finance idea ("fixed vs variable"). Rent + wages are the costs that stay; we add them up. |
| — (new) What do you take home from the business in a normal month? | Keep (new) | A fact every owner knows. Lets us show "what's left after you pay yourself" and notice when an owner draws more than the business makes. |
| — (new) The check: "Here's what your numbers say" | New step | Sarah shows gross profit, net profit and both margins with their plain names; the owner confirms or types their own "what was left". If theirs and ours differ by more than 20% (and ₦50k), one plain question: which is closer? |
| About how much came in during all of last year? | Keep (optional) | Can't be calculated: doubling six months tells us nothing new (we offer it, but it then counts as rough). |
| What would your equipment fetch today? | Keep | Only the owner knows. |
| What's the stock on your shelves worth? (worded for the trade) | Keep, with an estimate | Offered from what they spend on stock and how long the trade usually holds it; taking our estimate counts as rough. |
| How much is in the business account right now? | Keep | |
| Does the business owe anyone money? | Keep | Debts can't be derived. |
| How do customers mostly pay you? | Keep | |
| Got bank statements or POS slips? | **Reword** | Now asks for the five accounting documents this valuation needs (or a set Capstack drafts from the answers). |

## Chapter 03: How you make money (shared; depth set by the valuation's purpose)

Rebuilt as a check-up on the nine blocks of the Business Model Canvas (*Business Model Generation*), in plain words.
None of these can be calculated, so all are kept; four are new.

| Question | Canvas block | Mark |
|---|---|---|
| Who mostly buys from you? | Customers | New |
| Why do customers buy from you and not the shop next door? | What you offer | Keep |
| How do people find you and pay you? | How they find you | Keep |
| Do the same customers come back? | Relationships | Keep |
| How many different ways does money come in? | Money in | Keep |
| Is your money mostly regular, or one-off sales? | Money in | New |
| If your biggest customer stopped buying, how much would you lose? | Customers (dependence) | Keep |
| If you put your prices up a little, would most customers stay? | What you offer (strength) | New |
| What could the business not run without? | What it needs | Keep |
| Do you own or rent where the business runs? | What it needs | Keep |
| Could the business run for a month without you? | Key people | Keep |
| If your best worker left, would sales drop? | Key people | New |
| If your main supplier stopped selling to you, would you be in trouble? | Who you rely on | Keep |
| What would a competitor need to copy you? | What you offer (protection) | New |
| (costs) | Costs | **Calculate instead**: margins come from chapter 02 |

Depth by purpose: **light** (curious, something else) 5 questions; **standard** (loan) 9; **full** (selling,
investor or partner, legal) all 14.

## Chapter 04: About this valuation (one per valuation)

New. Only questions the purpose needs, all facts the owner knows.

| Purpose | Questions |
|---|---|
| Curious | none |
| Loan | How much do you want to borrow? · What do you pay each month on loans you have now? · What could you offer as security? |
| Investor or partner | Who owns the business now? · How much are they putting in? · What share are you offering? · Where would the money go? |
| Selling | Why are you selling? · Would you stay on to hand over? · What goes with the business? |
| Legal matter | What's it about (partner dispute, merger, buyout, divorce)? · What date should the value be as of? · Who owns what, and what did each put in? · Has anyone put in more than money? |
| Something else | What's it for (insurance, family, planning ahead)? |

## Estimates we offer (`suggest.ts`)

| Estimate | Mark |
|---|---|
| Last month's total costs from the trade's typical margin | Retired: costs are now asked in parts. Kept in code for old files. |
| Fixed costs from the trade's share | Retired: calculated from rent + wages. |
| Stock or ingredients bought (new) | Offered from sales × the trade's share of costs that move with sales. Counts as rough if taken. |
| Last year's sales = six months × 2 | Keep; counts as not given. |
| Stock on hand | Keep; counts as rough. |

## Dependency map: what each calculated figure needs

All monthly figures are for last month unless the six-month picture is shown. Names in brackets are the field
names in `Numbers`.

| Calculated figure | Plain name shown to the owner | Needs |
|---|---|---|
| Total costs (`lastMonthCosts`) | What went out last month | stock bought + rent + wages + everything else (or the owner's own "what was left", if they chose theirs: sales − that) |
| Fixed costs (`fixedCosts`) | Costs that stay the same in a slow month | rent + wages |
| Gross profit | What's left after paying for what you sold | sales − stock bought |
| Gross margin | Of every ₦100 that comes in, what's left after paying for what you sold | gross profit ÷ sales |
| Running costs | Rent, wages and everything else | rent + wages + everything else |
| Net profit (seller's earnings) | What's left for you, before you pay yourself | sales − all costs |
| Net margin | Of every ₦100, what's left for you | net profit ÷ sales |
| After you pay yourself | What's left after you pay yourself | net profit − what you take home |
| Six-month picture | Sales, costs, what's left, month by month | the six months + fixed costs + the share of costs that move with sales |
| Sales band (chapter 01) | Roughly what comes in a month | average of the six months |
| Trend | Growing, holding steady, shrinking | the six months (+ last year's sales, less ~18% price rises) |
| What it owns | Equipment and stock | equipment + stock × 80% |
| What you'd keep | After paying debts and adding cash | value + cash − what's owed |
| Safe monthly repayment (loan) | What the business could repay each month | (net profit − loans you pay now) ÷ 1.5 |
| Price of a share (investor) | What their share is worth | value × share offered; and what their money implies: amount ÷ share |
| Each party's part (legal) | What each owner's share is worth on the date | value × each owner's share |
| Specific risk | (not shown by name) "What holds it back" | the chapter 03 answers |
