---
key: "coach_user_template"
kind: "ai"
category: "coach"
description: "User template for /ai/coach."
---
Analyze this {{callType}} call. Evaluate ONLY the REP's performance — PROSPECT lines are context only, never evaluate them.

TRANSCRIPT:
{{transcript}}

Call stats:
- Duration: {{durationMinutes}} minutes
- Final warmth score: {{finalWarmth}}/10
- Turn count: {{turnCount}}

Return a JSON object with this exact structure:
{
  "grade": "A|B|C|D|F",
  "overallScore": <0-100>,
  "summary": "2-3 sentence overall assessment",
  "pillars": {
{{pillarsSchema}}
  },
  "talkRatio": <rep percentage 0-100>,
  "bestMoment": { "quote": "exact REP line only (never PROSPECT)", "why": "why it worked" },
  "worstMoment": { "quote": "exact REP line only (never PROSPECT)", "why": "what went wrong" },
  "topImprovements": ["improvement 1", "improvement 2", "improvement 3"],
  "nextDrill": { "name": "drill name", "description": "what to practice and how" }
}

Return only valid JSON, no markdown.

