/**
 * prompts/**\/*.md  ->  generated/prompts.json
 *
 * The output is both the npm package payload (the gateway's compiled-in baseline) and the
 * artifact deployed to PROMPTS_DIR on the server. One build, two delivery paths.
 *
 *   bun scripts/build.ts            # writes generated/prompts.json
 *   bun scripts/build.ts --check    # fails if the committed file is stale (used by CI)
 *
 * Version comes from PROMPTS_VERSION (set by the release workflow from the git tag) and falls
 * back to "dev" so a local build is always distinguishable from a released one.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'generated', 'prompts.json');

const CHECK = process.argv.includes('--check');

export interface PromptMeta {
  kind: 'train' | 'ai';
  category: string;
  description: string;
}

export interface PromptBundle {
  version: string;
  contractVersion: number;
  /** Fingerprint of the gateway contract this artifact was validated against. */
  contractHash: string;
  generatedAt: string;
  train: Record<string, string>;
  ai: Record<string, string>;
  meta: Record<string, PromptMeta>;
}

/**
 * Minimal frontmatter parser. Values are JSON-encoded by the exporter, so a colon, quote or
 * newline in a description cannot break parsing and we need no YAML dependency.
 */
function parseFrontmatter(source: string, file: string): { meta: Record<string, string>; body: string } {
  if (!source.startsWith('---\n')) throw new Error(`${file}: missing frontmatter`);
  const end = source.indexOf('\n---\n', 4);
  if (end === -1) throw new Error(`${file}: unterminated frontmatter`);

  const meta: Record<string, string> = {};
  for (const line of source.slice(4, end).split('\n')) {
    if (!line.trim()) continue;
    const sep = line.indexOf(':');
    if (sep === -1) throw new Error(`${file}: malformed frontmatter line "${line}"`);
    const key = line.slice(0, sep).trim();
    const raw = line.slice(sep + 1).trim();
    try {
      meta[key] = typeof JSON.parse(raw) === 'string' ? (JSON.parse(raw) as string) : raw;
    } catch {
      meta[key] = raw;
    }
  }
  // Body keeps a single trailing newline off — the exporter adds one, the model should not see it.
  return { meta, body: source.slice(end + 5).replace(/\n$/, '') };
}

function readDir(kind: 'train' | 'ai', into: Record<string, string>, meta: Record<string, PromptMeta>): number {
  const dir = resolve(ROOT, 'prompts', kind);
  const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  for (const file of files) {
    const parsed = parseFrontmatter(readFileSync(resolve(dir, file), 'utf8'), `prompts/${kind}/${file}`);
    const key = parsed.meta.key;
    if (!key) throw new Error(`prompts/${kind}/${file}: frontmatter has no "key"`);
    if (key !== file.replace(/\.md$/, '')) {
      throw new Error(`prompts/${kind}/${file}: frontmatter key "${key}" does not match the filename`);
    }
    if (into[key] !== undefined) throw new Error(`duplicate key "${key}"`);
    into[key] = parsed.body;
    meta[key] = {
      kind,
      category: parsed.meta.category ?? kind,
      description: parsed.meta.description ?? '',
    };
  }
  return files.length;
}

const train: Record<string, string> = {};
const ai: Record<string, string> = {};
const meta: Record<string, PromptMeta> = {};

const trainCount = readDir('train', train, meta);
const aiCount = readDir('ai', ai, meta);

const contract = JSON.parse(readFileSync(resolve(ROOT, 'contract', 'contract.json'), 'utf8')) as {
  contractVersion: number;
  contractHash: string;
};

const bundle: PromptBundle = {
  version: process.env.PROMPTS_VERSION ?? 'dev',
  contractVersion: contract.contractVersion,
  // Travels to the server so the deploy can refuse an artifact validated against a contract the
  // target gateway does not actually run — before the symlink is touched.
  contractHash: contract.contractHash,
  // Stable under --check: a differing timestamp must not be reported as staleness.
  generatedAt: new Date().toISOString(),
  train,
  ai,
  meta,
};

function serialise(b: PromptBundle): string {
  return `${JSON.stringify(b, null, 2)}\n`;
}

/** Compare everything except the fields that legitimately move on every build. */
function isStale(committed: string, fresh: PromptBundle): boolean {
  const parsed = JSON.parse(committed) as PromptBundle;
  const strip = (b: PromptBundle) => JSON.stringify({ train: b.train, ai: b.ai, meta: b.meta, contractVersion: b.contractVersion, contractHash: b.contractHash });
  return strip(parsed) !== strip(fresh);
}

if (CHECK) {
  let committed: string;
  try {
    committed = readFileSync(OUT, 'utf8');
  } catch {
    console.error('✗ generated/prompts.json is missing — run: bun run build');
    process.exit(1);
  }
  if (isStale(committed, bundle)) {
    console.error('✗ generated/prompts.json is stale — run: bun run build, then commit the result');
    process.exit(1);
  }
  console.log(`✓ generated/prompts.json is up to date (${trainCount + aiCount} prompts)`);
} else {
  mkdirSync(resolve(ROOT, 'generated'), { recursive: true });
  writeFileSync(OUT, serialise(bundle), 'utf8');
  console.log(`✓ ${trainCount} train + ${aiCount} ai = ${trainCount + aiCount} prompts -> generated/prompts.json (version ${bundle.version})`);
}
