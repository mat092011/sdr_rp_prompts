# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working Agreement

Biased toward caution over speed. Use judgment on trivial tasks.

**Think before coding.** State assumptions; ask when uncertain. Present multiple readings rather
than silently picking one. If a simpler approach exists, say so.

**Simplest thing that works.** Nothing speculative — no unrequested features, no abstractions for
single-use code, no handling for impossible states.

**Surgical changes.** Every changed line traces to the request. Don't improve adjacent prompts or
reformat files you were not asked to touch. A prompt edit is a *behaviour* change: keep the diff
small enough to reason about.

**Verify, don't assume.** `bun run check` before every push. Report what actually happened,
including failures.

## What this repo is

The source of truth for every AI prompt in the Neurobound sales platform (`sdr_rp`). Prompts used to
live only as rows in the production database, with no history and no validation — this repo replaced
that. Each gateway can load a prompt bundle independently of the app build.

There are no per-tenant prompts. Every tenant gets the same text.

## Commands

```bash
bun run build          # prompts/**/*.md -> generated/prompts.json
bun scripts/build.ts --check   # fail if the committed artifact is stale (CI rule 7)
bun test test/         # the gate (rules 1-6)
bun run check          # build + test, what you run before pushing
```

By default the gate uses the local gateway at `http://localhost:3001/prompt-contract`.
Set `CONTRACT_URL` to check another gateway or `CONTRACT_FILE` to check an offline export. See
the [README](README.md#build-and-check) for the export command.

## Layout

```
prompts/train/*.md   23 call-simulator prompts  (train_prompts in the old DB)
prompts/ai/*.md      19 everything-else prompts (ai_prompts in the old DB)
generated/prompts.json   generated from prompts/ — committed, and is the deployed artifact
src/index.js             hand-written shim; keep it dependency-free and build-free
server/deploy-prompts.sh legacy server-side installation script
contract/               gitignored; only local offline exports land here
```

`generated/prompts.json` is committed with `version: "dev"` and `contractHash: ""`. Both describe
the *release*, not the prompt text, and are stamped by the deploy — which is why `--check` compares
prompt content only.

Each prompt file is YAML frontmatter (JSON-encoded values, so colons and quotes are safe) plus the
body:

```markdown
---
key: "chat_system"
kind: "train"
category: "train"
description: ""
---
You are {{name}}, {{title}} at {{company}} …
```

The frontmatter `key` must equal the filename. It carries **no variable list** — variables are the
app's truth and are read from the target's `/prompt-contract`.

## The contract: `vars` vs `requiredVars`

Fetched live from `GET /prompt-contract` on the environment a run targets — the same table as
`sdr_rp`'s `gateway/src/lib/prompt-contract.ts`, served rather than copied. For each key:

- **`vars`** — every `{{placeholder}}` the gateway supplies at that call site. An allowed *superset*.
- **`requiredVars`** ⊆ `vars` — placeholders a prompt must still reference for the feature to work.

The split is what lets the two repos change independently. Adding a variable: the app ships it in
`vars` first, a prompt PR uses it later. Removing one: the prompt stops using it first, the app drops
it from both later. Neither repo can go red because of the other's timing.

To change what a prompt may use, edit the contract **in `sdr_rp`** and deploy that app. There is
nothing to sync here: the gate reads the contract from the target, so a new `var` is visible the
moment the environment runs it.

There used to be a committed `contract/contract.json`, kept fresh by a workflow that opened PRs.
That copy is how the repos drifted — releases `v2026.07.31-7` onward passed a gate built against a
contract no deployed gateway ran, all nine were refused by the deploy pre-flight, and staging spent
a day serving its compiled-in baseline while reporting success. A copy you have to sync is a copy
that will be stale.

## The gate (7 rules)

Run `bun run check` before committing prompt edits. The checks are deterministic and make no model calls.

1. Completeness — every contract key has a file, no unknown files, frontmatter matches the contract.
2. Placeholder bounds — `placeholders ⊆ vars` **and** `requiredVars ⊆ placeholders`.
3. `chat_matrix_*` / `chat_personality_*` contain **no placeholders at all**. They are injected as
   *values* into `chat_system`, and `String.replace` does not rescan inserted text, so a `{{x}}`
   inside one reaches the model literally.
4. `coach_pillars_*` — every line parses as `key|label|description`. The gateway's parser silently
   drops malformed lines, so a whole pillar can vanish from a report with no error.
5. Text validity — non-empty, within the length limit, no C0/C1 control characters.
6. Render smoke — rendering with the contract vars leaves no literal `{{`.
7. `generated/prompts.json` matches the sources.

The gateway re-runs equivalent checks when it loads an artifact, against the contract the running
binary was actually compiled with. A prompt that fails is **rejected and the previous one keeps
serving** — so a bad deploy is a non-event, not an outage.

## Editing and loading prompts

1. Edit the Markdown sources on a branch.
2. Run `bun run check` against the target gateway contract and commit the generated artifact with its sources.
3. To try the changes, set `PROMPTS_DIR` to the absolute path of this checkout's `generated` directory and restart the gateway. Inspect `promptsVersion`, `promptsSource` and `lastPromptLoad` on its `/health` route.

The original GitHub Actions deployment workflow has been retired. Each installation manages its own prompt releases.

## Rules

- Files in this repo are **English-only** (prompt bodies may instruct the model to answer in another
  language, but the repo's own text is English).
- Never hand-edit `generated/prompts.json` — run `bun run build`. `contract/` is gitignored; a file
  there is a local export and is never the source of truth.
- Never commit `tenant-prompt-archive-*.json` — customer data, and `.gitignore`d for that reason.
- `sequences_system` and `sequences_user_template` are read at request time by `sdr_rp`'s
  `routes/ai/sequences.ts`, so their text governs runtime. Two consequences the gate cannot catch:
  - **Their output is parsed, not read.** The route validates against a Zod envelope
    (`{ sequence: [{ email, sendDay, type, subject, body }] }`) with a fixed five-value `type` enum,
    and rejects the whole response otherwise. Changing the output contract in these two files
    breaks generation outright — it does not degrade.
  - `body` must carry the greeting and the sign-off. `output-validation.service.ts` looks for the
    recipient's and sender's names in `body` alone, and a miss is a hard violation.
- A prompt release whose `contractHash` differs from the running gateway's is **refused before the
  symlink swap**. When a change here depends on new contract `vars`, the gateway carrying them has
  to be deployed first; otherwise the deploy is a no-op with a confusing log line.
