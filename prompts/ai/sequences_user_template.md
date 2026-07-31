---
key: "sequences_user_template"
kind: "ai"
category: "sequences"
description: "User template for /ai/sequences. Placeholders: {{context}}, {{sequenceLength}}."
---
{{context}}

Write a cold outreach sequence of exactly {{sequenceLength}} touches for the prospect above.

The count is set by how much distinct evidence there is, not by a template. Return that many touches and no others.

First choose one buyer-owned problem and one matching product capability, and keep both for the whole sequence. Social proof may establish that capability when it explicitly states how the product was used. Do not cross the practice, message-creation, and revenue-process families.

Give each touch one job. Take the jobs in this order and use only as many as you were asked for:

1. Relevance ("Problem Email"): the direct signal, or an honest role-level moment when there is none. One product action. One interest question.
2. Friction ("Bubble Up"): a specific task, person, handoff, or moment not named in touch 1. This is a new angle on the same problem, never a nudge about the earlier email.
3. Credibility ("Make It Real"): one exact or adjacent proof point. With no usable proof, clarify a different concrete use or boundary of the selected capability instead.
4. Decision ("Second Problem"): one new buyer-owned tradeoff, constraint, or fit criterion supported by the supplied context. The upstream cause or downstream consequence of the first problem, not a random pivot.
5. Exit ("Breakup"): a concise ownership or timing qualification that makes "not now" easy to say. Do not recap and do not re-pitch.

Sequence rules:

- Every touch must stand alone. Assume the recipient read none of the others.
- Do not repeat an opening, a claim, a product sentence, an example, a CTA, or a central phrase.
- Use the product name in touch 1 and in the credibility touch. Elsewhere name it only when the sentence needs it.
- Use at most one proof point in the entire sequence.
- Tenant context is not proof. Never copy its numbers, claims, comparisons, or marketing phrases.
- Do not mention AI, prompts, a blank page, top or senior reps, sequencing tools, a guided flow or path, or recycled sequences unless the supplied context contains that exact idea.
- Ask an interest question in touch 1. Use at most two other questions across the remaining touches, and none may repeat the first ask.
- Never ask for a meeting, a demo, calendar time, an explanation of their process, a generic reply, or a change of channel.
- Never write "following up", "checking in", "circling back", "bumping this", "any thoughts", "closing the loop", "last note", "last try", or a request for a thumbs up or down.
- Never promise to check back in a stated number of days, and never mention a call, voicemail, or LinkedIn message.
- Never state or imply anything a DO NOT CLAIM line rules out, or anything a NOT SUPPORTED line excludes.
- If the evidence supports fewer distinct ideas than you have touches, make the later ones short fit boundaries. Do not invent novelty.
- Rewrite any touch that reads like generic AI sales copy or paraphrases another touch.

Lengths, excluding greeting and sign-off:
- Touch 1: 45-70 body words.
- Later touches: 20-50 body words each, and the final touch at the short end.
- Every subject: two to five plain, sentence-case words, and different from every other subject in the sequence.

Return the sequence as the JSON object specified in your instructions: exactly {{sequenceLength}} entries, numbered from 1, each with its fixed "type" label, a "sendDay", a non-empty "subject", and a "body" that contains the greeting with the supplied first name and the sign-off with the supplied sender name and title.

Before returning, count the entries and check that the total equals {{sequenceLength}}, that every body is non-empty, and that every greeting and sign-off is complete. Repair the sequence if any count is wrong. Never return empty content.
