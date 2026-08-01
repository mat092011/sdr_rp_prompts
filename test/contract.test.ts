/**
 * The gate. Every push runs this; nothing reaches staging or prod without it passing.
 *
 * The contract is fetched **live** from the environment this run targets:
 *
 *   CONTRACT_URL   default https://api-staging.neurobound.tech/prompt-contract
 *   CONTRACT_FILE  a local export, for working offline or against an unreleased contract
 *                  (sdr_rp: bun gateway/scripts/export-prompt-contract.ts /tmp/contract.json)
 *
 * It used to be read from a committed contract.json kept in sync by a workflow that opened pull
 * requests. That is precisely how the repos drifted — releases v2026.07.31-7 onward passed a gate
 * built on a contract no deployed gateway ran. Fetching from the deploy target means "the gate is
 * green" and "these prompts work there" are the same statement, and there is no copy to go stale.
 *
 * The rules stay duplicated here rather than imported: this repo cannot import TypeScript from the
 * app repo, and the gateway re-runs equivalent checks on load. So a prompt is validated twice —
 * here against the contract the target serves, and there against the one it compiled.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

interface ContractEntry {
  kind: 'train' | 'ai';
  vars: string[];
  requiredVars: string[];
  rule?: 'noPlaceholders' | 'pillarLines';
  deprecated?: true;
}

interface Contract {
  contractVersion: number;
  contractHash: string;
  promptKeys: string[];
  aiPromptKeys: string[];
  aiPromptCategories: string[];
  limits: { MAX_TRAIN_PROMPT: number; MAX_AI_PROMPT: number };
  invalidCharsRegex: string;
  contract: Record<string, ContractEntry>;
}

/** The payload shape this gate understands. A gateway serving anything else fails loudly. */
const SUPPORTED_CONTRACT_VERSION = 1;
const DEFAULT_CONTRACT_URL = 'https://api-staging.neurobound.tech/prompt-contract';

async function loadContract(): Promise<Contract> {
  const file = process.env.CONTRACT_FILE;
  if (file) {
    console.log(`contract: ${file}`);
    return JSON.parse(readFileSync(resolve(file), 'utf8')) as Contract;
  }

  const url = process.env.CONTRACT_URL ?? DEFAULT_CONTRACT_URL;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `cannot read the contract from ${url} (HTTP ${response.status}). The target gateway must be ` +
        'reachable and serving GET /prompt-contract, or set CONTRACT_FILE to a local export.',
    );
  }
  const loaded = (await response.json()) as Contract;
  console.log(`contract: ${url} -> ${loaded.contractHash}`);
  return loaded;
}

const contract = await loadContract();

if (contract.contractVersion !== SUPPORTED_CONTRACT_VERSION) {
  throw new Error(
    `contract shape v${contract.contractVersion}, this gate understands v${SUPPORTED_CONTRACT_VERSION}. ` +
      'Update test/contract.test.ts before deploying prompts against it.',
  );
}
const invalidChars = new RegExp(contract.invalidCharsRegex);
const allKeys = [...contract.promptKeys, ...contract.aiPromptKeys];

function parse(file: string): { meta: Record<string, string>; body: string } {
  const source = readFileSync(file, 'utf8');
  const end = source.indexOf('\n---\n', 4);
  const meta: Record<string, string> = {};
  for (const line of source.slice(4, end).split('\n')) {
    if (!line.trim()) continue;
    const sep = line.indexOf(':');
    const raw = line.slice(sep + 1).trim();
    try {
      meta[line.slice(0, sep).trim()] = JSON.parse(raw) as string;
    } catch {
      meta[line.slice(0, sep).trim()] = raw;
    }
  }
  return { meta, body: source.slice(end + 5).replace(/\n$/, '') };
}

function loadAll(): Map<string, { meta: Record<string, string>; body: string; kind: 'train' | 'ai'; file: string }> {
  const out = new Map<string, { meta: Record<string, string>; body: string; kind: 'train' | 'ai'; file: string }>();
  for (const kind of ['train', 'ai'] as const) {
    const dir = resolve(ROOT, 'prompts', kind);
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
      const parsed = parse(resolve(dir, file));
      out.set(file.replace(/\.md$/, ''), { ...parsed, kind, file: `prompts/${kind}/${file}` });
    }
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!))];
}

const prompts = loadAll();

// ── 1. completeness ──────────────────────────────────────────────────────────
describe('completeness', () => {
  test('every contract key has a prompt file', () => {
    expect(allKeys.filter((k) => !prompts.has(k))).toEqual([]);
  });

  test('no prompt file exists for an unknown key', () => {
    expect([...prompts.keys()].filter((k) => !allKeys.includes(k))).toEqual([]);
  });

  test('frontmatter kind and category agree with the contract', () => {
    const wrong: string[] = [];
    for (const key of allKeys) {
      const p = prompts.get(key)!;
      const entry = contract.contract[key]!;
      if (p.meta.kind !== entry.kind) wrong.push(`${key}: kind "${p.meta.kind}" != "${entry.kind}"`);
      if (p.kind !== entry.kind) wrong.push(`${key}: lives in prompts/${p.kind}/ but contract says ${entry.kind}`);
      if (entry.kind === 'ai' && !contract.aiPromptCategories.includes(p.meta.category!)) {
        wrong.push(`${key}: category "${p.meta.category}" is not a known AI_PROMPT_CATEGORY`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

// ── 2. placeholders within bounds ────────────────────────────────────────────
describe('placeholders', () => {
  // A prompt asking for input the gateway never sends is the exact failure that made the coach
  // model refuse with insufficient_input — it saw a literal {{context}}.
  test('no prompt uses a placeholder the gateway does not supply', () => {
    const bad: string[] = [];
    for (const key of allKeys) {
      const entry = contract.contract[key]!;
      if (entry.rule === 'noPlaceholders') continue;
      const unknown = placeholders(prompts.get(key)!.body).filter((v) => !entry.vars.includes(v));
      if (unknown.length) {
        bad.push(`${key}: {{${unknown.join('}}, {{')}}} — allowed: ${entry.vars.join(', ') || '(none)'}`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('every prompt still references its required placeholders', () => {
    const bad: string[] = [];
    for (const key of allKeys) {
      const entry = contract.contract[key]!;
      const used = placeholders(prompts.get(key)!.body);
      const missing = entry.requiredVars.filter((v) => !used.includes(v));
      if (missing.length) bad.push(`${key}: must reference {{${missing.join('}}, {{')}}}`);
    }
    expect(bad).toEqual([]);
  });

  test('generate framework fragments do not contain unresolved pseudo-placeholders', () => {
    const frameworkKeys = ['generate_framework_a', 'generate_framework_b', 'generate_framework_c', 'generate_framework_d'];
    const pseudoSlots = ['prospectName', 'prospectTitle', 'prospectCompany', 'signal', 'socialProof', 'senderName', 'senderTitle'];
    const bad: string[] = [];

    for (const key of frameworkKeys) {
      const body = prompts.get(key)!.body;
      for (const slot of pseudoSlots) {
        if (body.includes(`{${slot}}`)) bad.push(`${key}: unresolved {${slot}}`);
      }
    }

    expect(bad).toEqual([]);
  });
});

// ── 3. noPlaceholders ────────────────────────────────────────────────────────
// chat_matrix_* / chat_personality_* are injected as VALUES into chat_system. String.replace does
// not rescan inserted text, so a {{token}} in one of these reaches the model verbatim.
describe('injected fragments contain no placeholders', () => {
  test('chat_matrix_* and chat_personality_* are placeholder-free', () => {
    const bad: string[] = [];
    for (const key of allKeys) {
      if (contract.contract[key]!.rule !== 'noPlaceholders') continue;
      const used = placeholders(prompts.get(key)!.body);
      if (used.length) bad.push(`${key}: {{${used.join('}}, {{')}}}`);
    }
    expect(bad).toEqual([]);
  });
});

// ── 4. pillarLines ───────────────────────────────────────────────────────────
// parsePillarLines() silently drops malformed lines, so a whole pillar can vanish from the
// coach report with no error anywhere.
describe('coach pillar lists', () => {
  test('every line is key|label|description and the list is non-empty', () => {
    const bad: string[] = [];
    for (const key of allKeys) {
      if (contract.contract[key]!.rule !== 'pillarLines') continue;
      const lines = prompts.get(key)!.body.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!lines.length) bad.push(`${key}: defines no pillars`);
      for (const line of lines) {
        const parts = line.split('|').map((p) => p.trim());
        if (parts.length < 3 || !parts[0] || !parts[1]) bad.push(`${key}: malformed line "${line}"`);
      }
    }
    expect(bad).toEqual([]);
  });
});

// ── 5. text validity ─────────────────────────────────────────────────────────
describe('text validity', () => {
  test('non-empty, within length limit, no control characters', () => {
    const bad: string[] = [];
    for (const key of allKeys) {
      const entry = contract.contract[key]!;
      const body = prompts.get(key)!.body;
      const max = entry.kind === 'train' ? contract.limits.MAX_TRAIN_PROMPT : contract.limits.MAX_AI_PROMPT;
      if (!body.trim()) bad.push(`${key}: empty`);
      if (body.length > max) bad.push(`${key}: ${body.length} chars exceeds max ${max}`);
      const m = body.match(invalidChars);
      if (m?.index !== undefined) bad.push(`${key}: control character at position ${m.index}`);
    }
    expect(bad).toEqual([]);
  });
});

// ── 6. render smoke ──────────────────────────────────────────────────────────
describe('render', () => {
  test('rendering with the contract vars leaves no literal {{token}}', () => {
    const bad: string[] = [];
    for (const key of allKeys) {
      const entry = contract.contract[key]!;
      const vars = Object.fromEntries(entry.vars.map((v) => [v, `<${v}>`]));
      // Mirrors interpolate() in the gateway.
      const rendered = prompts.get(key)!.body.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? '');
      if (rendered.includes('{{')) bad.push(`${key}: still contains "{{" after rendering`);
    }
    expect(bad).toEqual([]);
  });
});

// ── 7. artifact freshness is enforced by `bun scripts/build.ts --check` in CI ──
