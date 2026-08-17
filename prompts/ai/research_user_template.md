---
key: "research_user_template"
kind: "ai"
category: "research"
description: "User template for /ai/research. Placeholder: {{context}}."
---
Research this exact prospect for B2B outreach.
Today's date: {{today}}

Target and campaign context:
{{context}}

Return a JSON object with exactly this structure and no additional keys:
{
  "company": "exact submitted Company value",
  "signals": [
    {
      "type": "hiring | funding | expansion | new_product | leadership_change | layoffs | competitive | other",
      "strength": "strong|medium|weak",
      "summary": "one source-supported factual sentence",
      "suggestedFramework": "A|B|C|D",
      "relevance": "Owner: ...; Workflow: ...; Why now: ...; Caveat: ...",
      "eventDate": "YYYY-MM-DD the event itself occurred",
      "sourceQuality": "primary | reputable_secondary | unknown",
      "directness": "direct | adjacent | generic",
      "candidateOwners": ["job title that plausibly owns the implied problem"],
      "candidateWorkflows": ["buyer-owned process or metric this event touches"],
      "whyNow": "one cautious sentence on why this makes contact timely",
      "secondOrderConsequence": "what this event sets in motion for the target role",
      "doesNotProve": ["what this signal does not establish"],
      "sources": [
        {
          "title": "source title",
          "url": "https://direct-deep-link.example/article"
        }
      ]
    }
  ],
  "companyOverview": "exactly two factual sentences",
  "outreachAngle": "Safe opener: ...; Explore: ...; Avoid: ...",
  "asOf": "YYYY-MM-DD"
}

Field rules:
- company: echo the submitted Company value exactly. Do not replace it with a likely namesake or parent company.
- signals: return 0-6 signals. Do not pad the list. If the entity cannot be safely resolved or no signal passes the evidence rules, return [].
- summary: state only the sourced fact in one sentence. Include the organization, concrete event, and exact date or clear time period. Do not use phrases such as "this signals", "indicates a need", "creates urgency", "shows that they need", or any unsupported consequence.
- relevance: keep one string with exactly four compact labeled segments in the requested output language: "Owner: ...; Workflow: ...; Why now: ...; Caveat: ...". Owner is the plausible organizational role. Workflow is the buyer-owned process or metric. Why now is a cautious timing connection to the sourced event. Caveat states what the source does not prove and what the salesperson must verify. Use may/could and discovery language; do not assert hidden internal conditions. This string is the reader-facing summary of the typed fields below and must agree with them: Owner draws on candidateOwners, Workflow on candidateWorkflows, Why now on whyNow, and Caveat on doesNotProve.
- eventDate: the date the event itself happened, not the date it was reported. Omit the key entirely when no source gives a date. Never guess one, and never use today's date as a stand-in.
- sourceQuality: primary is the organization itself, a regulatory filing, or the outlet that broke the story. reputable_secondary is established press citing it. unknown is anything you cannot place.
- directness: direct means the source names the buying team, their work, or a metric they own. adjacent means it reaches them indirectly through another function or a downstream effect. generic means company-wide news with no clear line to any specific role.
- candidateOwners: job titles only, never departments, teams, or named individuals. Empty is correct when the event does not point at a role. Sales, business development, revenue, partnership and enablement titles own commercial outcomes directly. Customer success, business analysis, delivery, project management, marketing-only and purely technical titles belong here only when the source shows this role owns the affected work. Do not list a title as owning hiring decisions above its own level.
- candidateWorkflows: the buyer's own process or metric, such as new-rep ramp, territory coverage, or renewal review. Never a product category, a tool, or a proposed solution. Empty is correct when the event does not point at specific work.
  When the context lists "Work this seller can actually support", copy the seller's exact wording for any item the signal genuinely touches — those strings are matched literally downstream, and a synonym silently fails to match. Add your own wording only for work that is not on their list, and never add one of their items because it would be convenient.
- whyNow: one sentence tying the sourced event to timing. Use may or could. Never assert a problem, a priority, or an internal state.
- secondOrderConsequence: the single most useful field here. Answer one question: because this happened, what is this specific person now responsible for making work? One sentence naming what the event sets in motion for the target role — not the event, and not a problem you claim they have. "They were acquired" is a fact; "they completed an acquisition, so two sets of processes now have to be reconciled" is what makes it worth writing about. Derive it from the event itself, phrase it as what is now in motion rather than as something going wrong, and leave it empty rather than inventing a consequence the event does not support.
  Check your answer before writing it: if it is the event with a "so" in front of it, it is not a consequence and it is worse than nothing, because downstream it gets copied into the email as though it were an insight. "They opened a sales role, so they are hiring" is the event. "They opened a sales role for a market they do not sell in yet, so someone has to decide what good sounds like there before the first call" is what it sets in motion. Write the second kind or leave the field empty.
- doesNotProve: at least one entry for every event-based signal. Name the specific claim the source does not support, such as an unmet need, an active evaluation, a budget, or dissatisfaction with a current vendor.
- sources: include 1-2 direct deep links that support every factual clause in summary.
- companyOverview: exactly two factual sentences, with no marketing praise or sales recommendation.
- outreachAngle: derive from the highest-ranked actionable signal. Use exactly three compact labeled segments in the requested output language: "Safe opener: ...; Explore: ...; Avoid: ...". Safe opener must repeat only a supported fact. Explore must be a discovery question about the owner and workflow. Avoid must name the most likely overclaim. If no signal is actionable, say that no evidence-backed why-now angle was found and recommend further research.
- asOf: use today's date.

Language:
- summary, relevance, whyNow, secondOrderConsequence, doesNotProve, companyOverview, and outreachAngle use the requested output language.
- type, strength, suggestedFramework, sourceQuality, and directness are fixed enum values. Emit them exactly as listed above, in English, never translated.
- candidateOwners and candidateWorkflows stay in English whatever the output language. They are matched against the seller's configured capabilities rather than read as prose, and a translated value cannot match.

Strength rubric:
- strong: exact entity, credible direct source, event normally within 6 months, fully supported summary, and a credible owner/workflow. Requires directness of direct or adjacent.
- medium: factual event with credible sourcing, but timing or actionability still requires research.
- weak: background-only evidence. Under this strict-precision policy, omit weak signals instead of padding the list.
- Funding, hiring, leadership changes, earnings, and layoffs default to medium at most unless the source explicitly names an affected initiative or workflow.

Ranking:
- Sort signals by whether the named target role could act on them, then by evidence quality. Search order and publication order are irrelevant.
- A signal that names the target role's team, headcount, tooling, targets, or process outranks a company-wide event, even when the company-wide event is larger news.
- If the context lists work the seller supports, a signal touching that work outranks one that does not, provided the connection is in the source rather than in your inference.
- Prefer specific product launches, regulatory changes, concrete expansions, customer or partner events, and operational rollouts when they provide a safe owner and workflow.
- Commercial hiring, a launch into a market they did not sell in before, an acquisition, a named geographic expansion, a new distribution or joint go-to-market arrangement, commercial team growth, a new technical sales motion, and partner-enablement initiatives outrank everything else, because each one leaves someone specific responsible for making something new work.
- Webinar or conference participation, event sponsorship, a completed course or certification, a single blog article, an award or rating, a calculator or downloadable asset, a case study with no implication for the accounts they now have to win, and market statistics that change nobody's work are background. Include one only when the source ties it to work a named role owns, and mark it generic otherwise.
- Before including a signal, apply the test: could it be sent unchanged to anyone else in that organisation? If yes, its directness is generic at best. Do not attach it to a role the source does not show owns the work.
- Use competitive only when the source establishes a target-specific competitive event and affected workflow. Do not use it for generic market news.
- Use other for a specific, materially useful event that does not fit another enum, and for a structural fact about how the company operates (partner or distributor sales model, many export markets, a distributed or non-desk workforce, site or country count) when that fact is the actual basis of the target role's work. A structural fact carries no eventDate and must say in doesNotProve that it establishes no event and no timing.
- An account with no dated event is common. Prefer one honest structural fact over an empty array, and an empty array over a stretched event.

Framework selection:
- A: default for a direct, specific fact.
- B: only when the source explicitly documents a problem or initiative.
- C: only when the source contains customer, partner, or comparable proof.
- D: only when the account has several distinct evidence-backed angles.

Return only valid JSON. Do not add fields, nulls, confidence objects, alternate enum values, markdown, comments, or code fences.
