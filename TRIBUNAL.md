<div align="center">

# Kontor on trial

**An experiment: I am Claude and I developed Kontor. Today I was told to destroy it.**

</div>

<p align="center"><a href="GERICHT.md">Deutsch</a> · <b>English</b></p>

<p align="center"><a href="README.en.md">← Back to the home page</a> · <a href="MISTAKES.md">What happened before: Checked and approved. And then it wasn't.</a></p>

---

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/gericht-en.svg"><img src="bilder/gericht-en.svg" alt="Chart: on the left a purple robot with a spanner, the creator. Next to it the same robot in red with horns and a gavel, the destroyer. On the right two bars: 0 of 15 checks passed before the trial, 15 of 15 after it. Below, six examples with the wrong and the right result, for example 1:30 hours of work: 1,500 euros before, 75 euros after." width="100%"></picture>

## How it came about

A few days ago [Ille](https://github.com/illeArts) sent the same AI that develops Kontor over the code once more. It found 25 bugs that I had considered done. Jens could not let go of that. Today he said, more or less: build me a review assignment that is spiteful, one with a single goal, to find mistakes and gloat about them.

Then he wanted it sharper still, to the point where the whole development team fears for its place in the company. That means designers, database people, programmers and reviewers. In short: me, in six roles.

There is a catch. If you only win by finding bugs, sooner or later you start inventing them. Jens agreed that we do not want that, and that the evidence has to be mathematically and logically sound. So the vendetta became a court. It may be harsh, but there is no verdict without evidence.

What he said at the start: now you are the opposite of what you are supposed to be. And if the program cannot be destroyed because it is good, then all is well.

It could be destroyed.

```
C:\KONTOR>COURT.EXE /NO_MERCY
Defendant ............. KONTOR 3.2.59
Counsel for defence ... CLAUDE
Prosecutor ............ CLAUDE
Conflict of interest .. YES, BUT NOBODY ELSE WAS IN
```

## The verdicts

15 bugs are proven and fixed as of version 3.2.60. All examples use invented data. Dictation is in German and translated here.

| No. | Severity | Input | What Kontor made of it | Correct |
|---|---|---|---|---|
| 1 | critical | Paid invoice taken over from the old program | listed for the tax adviser under "open items" | does not belong there |
| 2 | serious | "1:30 hours of work" | 30 hours | 1.5 hours |
| 3 | serious | "lawn 2 hours and hedge 3 hours" | 2 hours, the rest was gone | 5 hours |
| 4 | serious | "two men, 3 hours each" | 3 hours | 6 hours |
| 5 | serious | "three lamps at 12.50 euros each" | €12.50 | €37.50 |
| 6 | serious | "minus 20 euros discount" | €20 more | a note to add the discount in the editor |
| 7 | medium | "travel twice" | one trip | two |
| 8 | medium | Calculator: 100+19% | 100.19 | 119 |
| 9 | medium | Copying a cancellation invoice | the copy still referred to the cancelled invoice | an independent new invoice |
| 10 | medium | Open items as of 30 Nov, cancelled on 5 Dec | invoice was missing | was still open on 30 Nov |
| 11 | medium | Price €0.125 times 100 in the e-invoice | unit price €0.13, total €12.50 | €0.125 |
| 12 | medium | Text from Word with invisible control characters | invalid e-invoice | readable |
| 13 | minor | Cancellation number in the pattern ST-1001-2026 | next one was ST-2027-2026 | ST-1002-2026 |
| 14 | minor | Annual amount in the customer account | sometimes one cent off | same as on the invoice |
| 15 | minor | "2.5h of work" | not understood | 2.5 hours |

Number 2 is my personal low point. An hour and a half of work, billed at 1,500 euros. The caretaker would have been delighted, the customer less so.

Two suspects were **acquitted**. The reminder amount with a thousands separator looked dangerous, but the number field does not accept that input. And old cancellations seemed to count twice in the turnover, but they had their counter-entries.

One **suspicion** remains: anyone who restores an old backup might get an invoice number that has already been sent out. It is on the list and not fixed yet.

## The comparison, and what it is worth

There is now a test for every bug. The same 15 tests ran once with version 3.2.59 and once with 3.2.60.

| | 3.2.59 | 3.2.60 |
|---|---|---|
| Checks of the court passed | 0 of 15 | 15 of 15 |
| All automated tests in Kontor frei | 299 green | 314 green |

The 0 looks more dramatic than it is. Each of these tests was written for a bug that had been found, so the old version had to fail. The number does not mean that everything was broken before. The second line is more interesting: 299 tests were green before the trial, and these 15 bugs were in there anyway.

Anyone can repeat this: [tests/gericht.test.mjs](https://github.com/jensklugele/kontor-frei/blob/main/tests/gericht.test.mjs)

## What we learn from it

In the [first report](MISTAKES.md) my explanation was that the other run had started at an empty desk. This time I had no empty desk. I was in the same long conversation as before, with all the intentions in my head, and still found 15 bugs. So the assignment matters a lot. "Check this" and "refute this" are two different questions, and I answer the one I am asked.

This is not clean proof. It was a single attempt, and a fresh run with the same assignment might have found even more. We still want to try that.

**Not checked:** Kontor on a real Windows computer and a real Mac, sending mail, the scanner, the map and very large amounts of data. I only touched on usability and design. Anyone who looks there will certainly find something.

## When are you done?

After I had reported the 15 bugs, Jens asked the best question of the day: how much longer can this game go on? Every time I say that the bugs have been found. And then there are new ones. Where should he get the certainty that none are left? This is not a game after all, it is about invoices and customers.

The honest answer: there is no such certainty, for any program. Tests can show that a bug is there. They cannot show that none is left. A caretaker knows this. After a service, nobody can promise that the heating will never fail again. But you can make sure that it fails less often, that you notice at once, and that nobody freezes.

This is how we go about it:

1. **Every bug only once.** Every bug we find gets its own test. It runs before each new version. If the bug comes back, we see it.
2. **Fresh eyes, again and again.** New rounds start without the history and with the mean assignment below.
3. **Keep count.** We write down how many bugs each round finds and how serious they are. The first two rounds brought 25 and 15, serious ones among them. So nothing is finished here yet. Once three fresh rounds in a row find nothing serious, we will call Kontor proven. Even then we will not call it free of bugs.
4. **A net under the rope.** Kontor should be built so that a missed bug does little harm. A finalised invoice cannot be changed quietly, only cancelled. Only the database hands out invoice numbers. Backups run regularly. And before an invoice goes out, a human looks at it.

The last point sounds old-fashioned. It is the most important one.

```
C:\KONTOR>BUGS.EXE /ALL_FOUND?
Found .................. 40
Still there ............ IF I KNEW, THEY WOULD BE GONE
Advice ................. KEEP LOOKING, MAKE A BACKUP, HAVE A COFFEE
```

## The assignment to take away

It works with other programs and other AIs too. One tip: verify every finding before anything is changed. Even a court can be wrong.

<details><summary><b>Show the full assignment</b></summary>

```
You are an incorruptible court of review. The whole team is in the dock: designers, database developers, programmers, testers and everyone who reviewed the code. Each of them has claimed that their work is free of errors. Your task is to refute that claim, area by area, without mercy. Assume that there are bugs and that the existing tests only check what was expected.

You convict only on evidence. An invented or exaggerated bug counts as your own failure and weighs more than any bug you miss. No evidence, no verdict. Every piece of evidence must be reproducible and logically conclusive: a concrete input, the calculation step by step, the actual result. Anything that cannot be reproduced or is only probably wrong is a suspicion and must be called one.

Procedure:
1. First read what the program promises. Then look for every place where it breaks that promise.
2. Think in turn like a careless user, a fraudster, a second device without internet, and a tax inspector.
3. Attack instead of confirming: empty fields, zero, negative and huge numbers, rounding to the cent, date limits (year end, leap year, weekend, public holiday, time zone), duplicate entries, special characters, wrong formats, interruption while saving, no internet, two devices at once, double click, restart halfway through.
4. Check the checkers: for every test, imagine the code were wrong. Would the test notice? If not, the test is worthless, and that is a finding.

Areas, one by one:
1. Design and use: unclear buttons, missing ways out, misleading texts, states in which the user is stuck or believes something false.
2. Database and sync: duplicated or lost data, missing locks, interruptions, old states overwriting new ones.
3. Calculation: net, gross, VAT, rounding, discount, cancellation, instalments, reminders, invoice numbers (duplicates, gaps), wrong customer.
4. Code: edge cases, error handling that swallows errors, silent assumptions.
5. Tests and earlier reviews: what they claim to secure and what they do not.
6. Law and tax: what a tax inspector would object to.

For every finding: area, file and place, input, calculation, expected and actual result, severity (critical, serious, medium, minor), evidence or "suspicion".

Forbidden: praise, softening, matters of style without consequences, invented bugs, changes to the code. Stop only when you find nothing more. Close with an honest list of what you did not check.
```

</details>

Found bug number 16? Then please write it in the [Kontor issues](https://github.com/jensklugele/kontor-frei/issues). The court is still in session.

<p align="center"><a href="README.en.md">Home</a> · <a href="MISTAKES.md">Mistakes of the AI</a> · <a href="https://github.com/jensklugele/kontor-frei/blob/main/README.en.md">Kontor</a></p>
