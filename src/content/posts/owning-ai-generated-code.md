---
title: "You Didn't Type It, But You Still Own It"
description: "A field note on shipping AI-generated code while still understanding it."
pubDate: 2026-12-17
---

*I use Claude Code every day. With the right skills and a clear prompt, I can turn a ticket into a working branch in the time it used to take me to open my editor. The speed is real. So is the silence that follows when a senior engineer asks me to walk through the pull request.*

## The question that tests understanding

I open the first changed file and read it from top to bottom, like a novel I am told I wrote. Halfway through the second file, I describe syntax instead of explaining a decision. Then comes the follow-up question: *"Why a cache here?"* I have no answer.

The tests pass. The diff looks clean. But between asking the model for code and opening the pull request, how the code works never made it into my head. I outsourced the typing and the understanding with it.

## What comprehension debt costs

Addy Osmani calls this **comprehension debt**. It is the growing gap between how much code an AI agent generates and how much of it a human understands. Technical debt lives in the repository. Comprehension debt lives in your head, and it becomes visible when someone asks you to defend a design choice.

That is the real shift AI brings to engineering. The bottleneck is now reviewing, understanding, and owning the code, not writing it. When tests pass and nobody can explain the change, you have shipped code that nobody can defend.

The feedback loop hides this problem. The code runs. The tests pass. Nobody stops you. The cost appears in a design review, an incident call, or a senior engineer's question you cannot answer. The steps below cover the mechanics; this post covers the mindset.

## Read the diff outside-in

The instinct to read an unfamiliar diff from top to bottom is backwards. Senior engineers do not read code like a novel. They read it outside-in. They start at the public entry point, such as a route or a handler, and follow one piece of data until it becomes an output or a state change. Then they audit the decisions along the way.

Sean Goedecke makes the same point. Comprehension comes from building a mental model of the whole before inspecting the parts. A diff is not a chapter of prose. It is a set of changes to a system, and your job is to explain how the system behaves differently now.

## The five-minute ownership pass

Before opening a pull request, I run a four-step pass on the diff. It takes about five minutes and separates reading code from owning it.

1. **Anchor the entry point and intent (30 seconds).** Where does execution start, and what changes in one sentence? For the diff below, the answer is a new discount handler on the orders route so checkout can apply a coupon code.
2. **Trace one concrete payload (2 minutes).** Pick a realistic input and follow its shape from the entry point to the side effect.
3. **Audit the non-obvious decisions (1 minute).** Look for silent assumptions, swallowed failures, and helpers introduced without a second caller.
4. **Rehearse the 30-second summary (1 minute).** Explain the change out loud before someone asks.

Here is the kind of diff I practice on:

```ts
// routes/orders.ts
export async function applyDiscountHandler(req, res) {
  const { orderId, couponCode } = req.body;
  const order = await orderRepo.findById(orderId);
  const discountCents = await couponService.redeem(couponCode, order.subtotalCents);
  order.totalCents = Math.max(0, order.subtotalCents - discountCents);
  await orderRepo.save(order);
  return res.json({ totalCents: order.totalCents });
}

// services/couponService.ts
export async function redeem(code: string, subtotalCents: number) {
  const coupon = await couponRepo.findByCode(code);
  if (!coupon || coupon.expiresAt < Date.now()) {
    return 0;
  }
  return Math.round(subtotalCents * (coupon.percentOff / 100));
}
```

Trace `{ orderId: 1042, couponCode: "SAVE20" }`:

- The handler loads the order and passes its subtotal to `couponService.redeem`.
- `redeem` looks up the coupon, rejects it if missing or expired by returning `0`, otherwise returns the rounded percentage of the subtotal.
- The handler subtracts that amount, clamps the total at zero, saves the order, and returns the new total.

Now I audit the diff. What happens when the coupon is expired or does not exist? The service returns `0`, so the order saves at full price and responds `200 OK`. The response does not tell the user their coupon failed. What if `percentOff` is above 100? `Math.max(0, ...)` clamps the total to zero without flagging anything. Neither behavior is wrong, but someone will ask about both, and now I know they exist.

Here is the summary:

> This PR adds coupon redemption through `applyDiscountHandler`. Execution starts at the orders route, loads the order, asks `couponService.redeem` for a discount based on the coupon's percentage, clamps the total at zero, saves the order, and returns the new total. The main tradeoff I checked is that an invalid or expired coupon returns zero silently, so the user sees a successful full-price order rather than an error.

That is what it sounds like to own a pull request you did not type.

## Move the understanding earlier

The five-minute pass saves time in review, but it is still cleanup. The bigger gain comes from building understanding before the diff exists. Anthropic's Claude Code guidance points to a simple loop:

1. **Plan before disk.** Enter Plan Mode, or ask for a four-bullet plan: entry point, data flow, files touched, and one edge case to watch. If the plan surprises you, steer it before the agent writes three hundred lines.
2. **Interrogate after implementation.** Do not stop at "Does it work?" Ask: "What alternatives did you reject, and where could this fail silently?" You want the reasoning while it is fresh.
3. **Get fresh eyes.** A long conversation builds confirmation bias. The model remembers why it wrote something and tends to defend it. Run `/code-review` in a fresh subagent, or `/clear` and start a new session, so a new context can critique the diff.

Simon Willison adds a useful trick. Tell Claude it owns the codebase and will maintain it long term. Prompts that frame ownership tend to produce fewer speculative helpers and cleaner diffs.

## Four AI smells that survive passing tests

Agents optimize for making tests pass now. Senior engineers optimize for what breaks at 2 a.m. six months from now. I run this scan on every diff before I open a pull request:

| Smell | What it looks like | Question to ask |
| --- | --- | --- |
| Silent error swallowing | `catch (err) { return []; }` | If the dependency fails, should we really pretend it succeeded? |
| Speculative over-abstraction | A factory or wrapper class with one caller | Is there a second caller today? If not, inline it. |
| Sequential N+1 loops | `await` inside a `for` loop | What happens with 500 items instead of 3? |
| Mock-heavy happy-path tests | Tests that only assert mocks returned what they were told | If I break the core logic, does this test fail? |

These patterns pass unit tests because the tests are small or use mocks. In production, they hide outages, slow down under load, and make the code harder to explain.

## Build a routine, but keep the final check human

Under deadline pressure, I will skip manual checklists. So I encoded the protocol into a `/pr-briefing` skill stored in `.claude/skills/pr-briefing/SKILL.md`. The skill inspects `git diff` without editing anything and produces four sections: intent and entry point, one payload's data flow, rejected alternatives, and an AI smell check with line numbers.

Here is the file:

````markdown
---
name: pr-briefing
description: Prepare a concise, senior-engineer-ready walkthrough of the current git diff.
---

Inspect `git diff` (staged and unstaged). Do NOT edit any files.
Produce a concise briefing in 4 sections:

1. **Intent & Entry Point**: One sentence on what changed and where execution starts.
2. **Data Flow (1 Concrete Payload)**: Trace one realistic input from entry point to output/state change.
3. **Decisions & Rejected Alternatives**: 2 bullets on why this approach was chosen over alternatives.
4. **AI Smell Check**: Explicitly check for silent error swallowing, N+1 loops, speculative abstractions, and mock-only tests. Flag any line numbers.
````

Run `/pr-briefing` after `/code-review` and before opening a pull request.

Anthropic's best practices suggest keeping `CLAUDE.md` short: build commands, test commands, hard architectural rules, generally under two hundred lines. Let situational workflows live in on-demand skills. That keeps the context window small until you need a briefing.

But a generated briefing has the same failure mode as generated code. Reading it makes the code familiar without making it understood. I keep the last minute for myself. I open the actual diff, verify one payload myself, and say the summary aloud once. Saying it from memory is what lets me answer when a senior engineer asks.

## What ownership actually means

I do not need to type every line to own a pull request. I need to name where execution enters, trace one piece of data through it, defend the tradeoffs, and point to the edge cases that could cause problems. The person reviewing the behavior does not care whether I typed the lines or Claude did.

AI gives me speed. Understanding is what turns that speed into ownership. Without it, I ship code faster than I can explain it, and the review exposes the gap.

The goal was never to type every line. It is to be able to explain every line.

**Primary sources:** [Addy Osmani on comprehension debt](https://addyosmani.com) · [Simon Willison on LLM-assisted engineering](https://simonwillison.net) · [Sean Goedecke on reading unfamiliar code](https://seangoedecke.com) · [Anthropic's Claude Code Best Practices](https://code.claude.com)
