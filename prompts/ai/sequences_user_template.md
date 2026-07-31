---
key: "sequences_user_template"
kind: "ai"
category: "sequences"
description: "User template for /ai/sequences. Placeholder: {{context}}."
---
Framework D: five short emails with five distinct jobs.

PROSPECT
Name: {prospectName}
Title: {prospectTitle}
Company: {prospectCompany}

SIGNAL
{signal if provided, otherwise: "None."}

SOCIAL PROOF
{socialProof if provided, otherwise: "None."}

SENDER
{senderName if provided}
{senderTitle if provided}

Return exactly five non-empty emails.

First choose one buyer-owned problem and one matching product capability. Social proof may establish that capability when it explicitly states how the product was used. Do not cross practice, message creation, and revenue-process governance.

Give each touch one job:

1. Relevance: direct signal or honest role-level moment, one product action, and one interest question.
2. Friction: a specific task, person, handoff, or moment not named in Email 1.
3. Credibility: one exact or adjacent proof point. If no usable proof exists, clarify a different concrete use or boundary of the selected capability.
4. Decision: one new buyer-owned tradeoff, constraint, or fit criterion supported by the input.
5. Exit: a concise ownership or timing qualification. Do not recap or re-pitch.

Sequence rules:

- Every email must make sense alone.
- Do not repeat an opening, claim, product sentence, example, CTA, or central phrase.
- Use the product name in Emails 1 and 3. Other touches may name it only when needed for clarity.
- Use at most one proof point in the entire sequence.
- Tenant context is not proof. Never copy its numbers, claims, comparisons, or marketing phrases.
- Do not mention AI, prompts, a blank page, top/senior reps, sequencing tools, a guided flow/path, or recycled sequences unless supplied in SIGNAL or SOCIAL PROOF.
- Ask an interest question in Email 1. Use at most two other questions across Emails 2-5, and none may repeat the first ask.
- Never ask for a meeting, demo, calendar time, process explanation, generic reply, or channel change.
- Never write "following up," "checking in," "bumping this," "any thoughts," "closing the loop," or "last try."
- If evidence supports only two or three useful ideas, make later touches short fit boundaries. Do not invent novelty.
- Rewrite any touch that looks like generic AI sales copy or paraphrases another touch.

Lengths:
- Email 1: 45-70 body words.
- Emails 2-4: 25-50 body words each.
- Email 5: 20-40 body words.
- Each subject: two to five plain, sentence-case words.

Output only:

Email 1 - [subject]

Hi [supplied first name],

[body]

Best,
[full supplied sender name]
[supplied sender title]

---

Repeat the complete structure for Emails 2-5.

Before returning, count five email headings, five non-empty bodies, five greetings with the supplied first name, and five complete sign-offs. Repair the sequence if any count is wrong. Never return empty content.
