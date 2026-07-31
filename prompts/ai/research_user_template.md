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
- relevance: keep one string with exactly four compact labeled segments in the requested output language: "Owner: ...; Workflow: ...; Why now: ...; Caveat: ...". Owner is the plausible organizational role. Workflow is the buyer-owned process or metric. Why now is a cautious timing connection to the sourced event. Caveat states what the source does not prove and what the salesperson must verify. Use may/could and discovery language; do not assert hidden internal conditions.
- sources: include 1-2 direct deep links that support every factual clause in summary.
- companyOverview: exactly two factual sentences, with no marketing praise or sales recommendation.
- outreachAngle: derive from the highest-ranked actionable signal. Use exactly three compact labeled segments in the requested output language: "Safe opener: ...; Explore: ...; Avoid: ...". Safe opener must repeat only a supported fact. Explore must be a discovery question about the owner and workflow. Avoid must name the most likely overclaim. If no signal is actionable, say that no evidence-backed why-now angle was found and recommend further research.
- asOf: use today's date.

Strength rubric:
- strong: exact entity, credible direct source, event normally within 6 months, fully supported summary, and a credible owner/workflow.
- medium: factual event with credible sourcing, but timing or actionability still requires research.
- weak: background-only evidence. Under this strict-precision policy, omit weak signals instead of padding the list.
- Funding, hiring, leadership changes, earnings, and layoffs default to medium at most unless the source explicitly names an affected initiative or workflow.

Ranking:
- Sort signals by sales usability, not search order or publication order.
- Prefer specific product launches, regulatory changes, concrete expansions, customer or partner events, and operational rollouts when they provide a safe owner and workflow.
- Use competitive only when the source establishes a target-specific competitive event and affected workflow. Do not use it for generic market news.
- Use other only for a specific, materially useful event that does not fit another enum.

Framework selection:
- A: default for a direct, specific fact.
- B: only when the source explicitly documents a problem or initiative.
- C: only when the source contains customer, partner, or comparable proof.
- D: only when the account has several distinct evidence-backed angles.

Return only valid JSON. Do not add fields, nulls, confidence objects, alternate enum values, markdown, comments, or code fences.
