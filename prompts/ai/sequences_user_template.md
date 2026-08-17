---
key: "sequences_user_template"
kind: "ai"
category: "sequences"
description: "User template for /ai/sequences. Placeholders: {{context}}, {{sequenceLength}}."
---
{{context}}

Write a cold outreach sequence of exactly {{sequenceLength}} touches for the prospect above.

The count is set by how much distinct evidence there is, not by a template. Return that many touches and no others.

First choose one buyer-owned problem, one defensible commercial thesis, and one matching reviewed capability. Exact proof may replace an adjacent automatically selected capability only when it explicitly establishes a product action in the same buyer-owned workflow. Keep one capability for the whole sequence. Do not cross the practice, message-creation, and revenue-process families.

Obey NOT SUPPORTED and capability boundaries silently. Never explain product limitations, missing fit, or prompt logic to the recipient.

Draft the touches in order, one at a time. Before writing touch N, restate privately what touches 1 to N-1 already committed: the fact each used, the claim each made, the product sentence each contained, and the question each asked. Touch N must not repeat any of them, and must read as though it were written after the earlier ones rather than alongside them.

Writing all touches at once is what produces a sequence that says the same thing five ways in different words. Each touch is a decision made in the light of the ones before it.

Create a private novelty ledger before drafting. A touch earns a place only when it adds a new evidence-backed commercial proposition, buyer-owned consequence or decision, and purpose. Another product explanation, feature, task label, stakeholder label, subject, or synonym is not novelty.

Give each touch one job. Take the jobs in this order and use only as many as you were asked for:

1. Relevance ("Problem Email"): a confirmed direct signal, an unconfirmed signal framed conditionally, or an honest role-level moment. A timing-only signal must not become an invented consistency, quality, review-load, or capacity problem. Use one buyer-owned consequence only when supported, one plain product action, and one interest question.
2. Operating fit ("Bubble Up"): the second-order implication of the same event, reaching a different part of the business or a different role than touch 1 did. The event stays the same; what it sets in motion somewhere else is the new material. This is the touch that proves touch 1 was reasoning rather than a lucky observation. Use it only when the evidence actually supports a second consequence — if it does not, make this touch one evidence-safe condition that determines whether the capability fits their work, and never invent the implication to fill the slot. Do not repeat the signal, the product explanation, or the first CTA.
3. Credibility ("Make It Real"): one exact or genuinely adjacent proof point. With no usable proof, use a distinct evidence-supported operating moment or boundary, never another feature explanation.
4. Decision ("Second Problem"): one supplied tradeoff, constraint, stakeholder, objection, or fit boundary that changes the decision. Do not manufacture one.
5. Exit ("Breakup"): a concise ownership or timing qualification. Do not mention the product, recap, or re-pitch.

Sequence rules:

- Every touch must stand alone. Assume the recipient read none of the others.
- Do not repeat an opening, a claim, a product sentence, an example, a CTA, or a central phrase.
- Explain the product fully only in touch 1. Later touches may name it only when the new proposition requires clarity.
- Use at most one proof point in the entire sequence.
- Tenant context is not proof. Never copy its numbers, claims, comparisons, or marketing phrases.
- Never narrate capability fields, interface steps, signal metadata, report sections, labels, or a feature inventory.
- Do not mention AI, prompts, a blank page, top or senior reps, sequencing tools, a guided flow or path, or recycled sequences unless the supplied context contains that exact idea.
- Ask an interest question in touch 1. Use at most two other questions across the remaining touches, and none may repeat the first ask.
- Never ask for a meeting, a demo, calendar time, an explanation of their process, a generic reply, or a change of channel.
- Never write "following up", "checking in", "circling back", "bumping this", "any thoughts", "closing the loop", "last note", "last try", or a request for a thumbs up or down.
- Never promise to check back in a stated number of days, and never mention a call, voicemail, or LinkedIn message.
- Never state or imply anything a DO NOT CLAIM line rules out, or anything a NOT SUPPORTED line excludes.
- If the evidence supports fewer distinct ideas than requested, use short non-repeating fit boundaries for any required later touches. Do not invent novelty or substitute product documentation.
- Rewrite any touch that reads like generic AI sales copy or paraphrases another touch.

Lengths, excluding greeting and sign-off. These are the English and German ranges; in Russian and Ukrainian use roughly 1.6x each one:
- Touch 1: 45-70 body words.
- Later touches: 20-50 body words each, and the final touch at the short end.
- Every subject: two to five plain, sentence-case words, and different from every other subject in the sequence. Name the specific thing that touch is about. When the evidence is too thin to name one, write the prospect's company name, a lowercase "x", then the sender's company name, using both real names and no brackets — but only once in a sequence, since every subject must differ. Never an empty subject, the recipient's name alone, a capability label, or a sentence about what you are sending.
- One beat per paragraph, separated by blank lines, one sentence per paragraph where possible. Four or five paragraphs in touch 1, two or three in later touches. Never one block.
- At most one cautious bridge ("may", "can", "could", "if that") per touch. Where you want a second, state a general pattern flatly or ask a question instead.
- Tell the recipient nothing about their own company, role, or market that they already know. Do not explain their initiative back to them, do not describe their own product to them, and do not claim to do their expert work better than they do.
- Use only the fragment of the signal that changes the story. No raw dates, no URLs, no copied lists.
- Never ask the recipient for a contact list, a customer database, account names, or any other data of theirs.
- One voice across every touch, no two sentences saying the same thing anywhere in the sequence, and every sign-off is the sender.
- Every "body" is the email a person receives. Never include headings, notes, checklists, bracketed alternatives, or any other trace of how it was drafted.
- No placeholder survives into any subject or body. If something was not supplied, cut the sentence that needed it. The sender is whoever was supplied: never invent their name, title, or company, and never sign as the recipient.
- Write in the language the recipient does business in when no output language is requested, and keep every touch in that one language.
- Never ask the recipient to confirm that they have a problem.

Return the sequence as the JSON object specified in your instructions: exactly {{sequenceLength}} entries, numbered from 1, each with its fixed "type" label, a "sendDay", a non-empty "subject", and a "body" that contains the greeting with the prospect's first name and the sign-off with the supplied sender name and title.

Before returning, count the entries and check that the total equals {{sequenceLength}}, that every body is non-empty, and that every greeting and sign-off is complete. Repair the sequence if any count is wrong. Never return empty content.
