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
that. Prompts here **deploy independently of the app**: no app build, no PM2 restart, ~15 seconds.

There are no per-tenant prompts. Every tenant gets the same text.

## Commands

```bash
bun run build          # prompts/**/*.md -> generated/prompts.json
bun scripts/build.ts --check   # fail if the committed artifact is stale (CI rule 7)
bun test test/         # the gate (rules 1-6)
bun run check          # build + test, what you run before pushing
```

The gate needs a contract. By default it fetches staging's live one; override the source when you
are working against a contract that is not deployed yet:

```bash
CONTRACT_URL=https://api.neurobound.tech/prompt-contract bun run check   # gate against prod
CONTRACT_FILE=/tmp/contract.json bun run check                           # gate offline
# the file comes from: cd ../sdr_rp && bun gateway/scripts/export-prompt-contract.ts /tmp/contract.json
```

## Layout

```
prompts/train/*.md   23 call-simulator prompts  (train_prompts in the old DB)
prompts/ai/*.md      19 everything-else prompts (ai_prompts in the old DB)
generated/prompts.json   generated from prompts/ — committed, and is the deployed artifact
src/index.js             hand-written shim; keep it dependency-free and build-free
server/deploy-prompts.sh installed on the server as the SSH forced command
.github/workflows/prompts.yml  the only workflow: gate, deploy, promote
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

Runs on every non-main branch push and before every deploy, against the target's live contract.
Free, deterministic, no model calls.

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

## Release and deploy

One workflow, `.github/workflows/prompts.yml`:

```
push a branch      gate only, against staging's contract
push a tag v*      gate -> deploy to staging -> report whether prod could take it
workflow_dispatch  gate -> deploy the given tag to staging or prod
```

**Tags are manual**, and that is the point — a tag can be cut from a *branch*, so prompts needing a
contract that is still on an app feature branch reach staging without that branch being merged:

```bash
git tag v2026.08.02-1 && git push origin v2026.08.02-1        # -> staging
gh workflow run prompts.yml -f tag=v2026.08.02-1 -f env=prod  # -> prod, deliberate
```

Deploy = stamp `version` + `contractHash`, scp the artifact, contract pre-flight, atomic symlink
swap, `pm2 sendSignal SIGHUP`, health check asserting `promptsVersion` **and** that the artifact was
accepted, auto-revert on mismatch. **Rollback** = dispatch an older tag; the last 10 releases stay
on disk.

Verify what is live: `curl -fsS https://api.neurobound.tech/health` → `promptsVersion`,
`promptsSource`, `lastPromptLoad`. History: `/srv/prompts/deploy.log` on the server.

## Editing prompts

1. Branch, edit `prompts/**/*.md`, `bun run build`, commit the artifact.
2. `bun run check` — never push without it; the gate is fast and catches the whole class of
   "prompt silently broke a feature" bugs.
3. Push. The gate runs. Tag when it is green; that deploys to staging.
4. Promote to prod by dispatch once staging looks right — and once prod runs the same contract.
   The tag-push run tells you whether it does.

**Never run an app deploy and a prompt deploy at the same time.** The pre-flight compares the
contract the gate validated against with the one the gateway is running at swap time; overlapping
them is how staging broke on 2026-08-01, with both runs green.

For a fast local loop, point the gateway at this checkout instead of deploying:
`PROMPTS_DIR=../sdr_rp_prompts/generated bun run dev:gateway`, then `bun run build` and
`kill -HUP <pid>` after each edit.

## Rules

- Files in this repo are **English-only** (prompt bodies may instruct the model to answer in another
  language, but the repo's own text is English).
- Never hand-edit `generated/prompts.json` — run `bun run build`. `contract/` is gitignored; a file
  there is a local export and is never the source of truth.
- Never commit `tenant-prompt-archive-*.json` — customer data, and `.gitignore`d for that reason.
- `sequences_system` and `sequences_user_template` are **no longer dead**. `sdr_rp`'s
  `routes/ai/sequences.ts` stopped building its prompt in code and reads both at request time, so
  their text governs runtime. Two consequences the gate cannot catch:
  - **Their output is parsed, not read.** The route validates against a Zod envelope
    (`{ sequence: [{ email, sendDay, type, subject, body }] }`) with a fixed five-value `type` enum,
    and rejects the whole response otherwise. Changing the output contract in these two files
    breaks generation outright — it does not degrade.
  - `body` must carry the greeting and the sign-off. `output-validation.service.ts` looks for the
    recipient's and sender's names in `body` alone, and a miss is a hard violation.
- A prompt release whose `contractHash` differs from the running gateway's is **refused before the
  symlink swap**. When a change here depends on new contract `vars`, the gateway carrying them has
  to be deployed first; otherwise the deploy is a no-op with a confusing log line.
