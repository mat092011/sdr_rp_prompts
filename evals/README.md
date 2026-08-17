# Prompt evaluation

Grades `../generated/prompts.json` — the artifact a deploy actually ships, not a copy. Run
`bun run build` first after editing a prompt, or this scores the previous version and reports the
wrong thing with no warning.

This directory is invisible to the gate: rule 1 only inspects files loaded from `prompts/**`, so
nothing here can make `bun run check` fail.

## Running it

No dependency is committed. This repo stays lean on purpose, so promptfoo is pulled per run at a
pinned version:

```bash
cd evals
export AI_OPENAI_API_KEY=sk-...     # the variable the gateway reads (gateway/.env.example)

npx promptfoo@0.122.0 eval --no-cache --output results.json                          # generate
npx promptfoo@0.122.0 eval -c promptfooconfig-sequences.yaml --no-cache \
    --output results-sequences.json                                                   # sequences

node report.cjs results.json               # per-assertion failures, grouped
node report.cjs results-sequences.json     # same, for the sequence run
npx promptfoo@0.122.0 view                 # web UI with full outputs
```

`--no-cache` is not optional. Without it a prompt edit still returns the previous run's completions.

Provider and grader are both `gpt-5.6-luna`, the gateway's `AI_DEFAULT_TEXT_MODEL` default. Graders
run at temperature 0; generation runs at 0.7, so rubric verdicts move between runs. **Treat a single
rubric failure as a hint and a repeated one as a finding.**

## How to read the numbers

**Score the mechanical checks and the judgement checks separately. Never combine them into one
number.** This is the same warning the `generate-eval` skill in `sdr_rp/.agents/skills/` carries,
and for the same reason — a combined figure there once read 37.5% and triggered weeks of prompt
iteration that the split figures showed was unnecessary.

Test-level pass/fail is misleading here: one scenario runs ~19 assertions and fails whole on any
single one. The assertion-level rate printed by `report.cjs` is the number to track.

The first run of a new check is usually measuring the check, not the prompt. The sequence harness
initially reported 50% test failure; most of it was the harness requiring a literal `Subject:` when
the gateway explicitly instructs the model to translate the subject label, flagging `POLIMUN` as a
template token, and treating a correctly transliterated `Олексій` as a substituted sender. Verify a
failure against the prompt text before acting on it.

## What is here

| File | Grades |
|---|---|
| `promptfooconfig.yaml`, `prompt.cjs`, `asserts.cjs` | `POST /ai/generate-emails` — 10 scenarios, 16 deterministic checks plus rubrics |
| `promptfooconfig-sequences.yaml`, `prompt-sequences.cjs`, `asserts-sequences.cjs` | `POST /ai/sequences` — 6 scenarios, 15 checks plus rubrics |
| `report.cjs` | Groups failures by check across either result file |

`prompt.cjs` and `prompt-sequences.cjs` rebuild the exact message pair each route sends, mirroring
`buildContextLines()` in `generation-evidence.service.ts` and the prompt assembly in
`routes/ai/sequences.ts`. **If those change, these must change with them** — the eval is only as
faithful as this mirror, and a stale mirror grades a payload the app never sends.

Every assertion in `asserts.cjs` names the corpus pair that motivated it, so a failure points at a
real email somebody had to rewrite before sending. The first five checks in `asserts-sequences.cjs`
mirror the route's own Zod envelope: a failure there rejects the whole response in production, so
they are outage checks rather than quality checks.

## Related, and not the same thing

`sdr_rp/.agents/skills/generate-eval/` drives the Generate feature end to end through a browser
against a live instance, measuring admission accuracy and runtime reliability. This harness grades
the prompt text directly with no app, no database and no browser.

Different layers, both worth having. Check both before building a third.
