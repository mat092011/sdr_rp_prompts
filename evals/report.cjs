/**
 * Groups eval failures by check.
 *
 *   node report.cjs [results.json]
 *
 * Test-level pass/fail is misleading: one scenario runs ~19 assertions and
 * fails whole on any single one. The assertion-level rate printed at the end
 * is the number to track. See README.md.
 */
const fs = require('fs');
const path = require('path');

const file = process.argv[2] ?? 'results.json';
if (!fs.existsSync(file)) {
  console.error(`No such results file: ${file}`);
  console.error('Run an eval first, e.g.  npx promptfoo@0.122.0 eval --no-cache --output results.json');
  process.exit(1);
}

const parsed = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
const rows = parsed.results?.results ?? parsed.results ?? [];

const tally = new Map();
let passed = 0;
let failed = 0;

for (const row of rows) {
  const components = row.gradingResult?.componentResults ?? [];
  for (const c of components) {
    const name =
      c.assertion?.type === 'llm-rubric'
        ? 'llm-rubric'
        : String(c.assertion?.value ?? '').split(':').pop();
    const entry = tally.get(name) ?? { pass: 0, fail: 0 };
    if (c.pass) {
      entry.pass++;
      passed++;
    } else {
      entry.fail++;
      failed++;
    }
    tally.set(name, entry);
  }

  console.log(`\n${row.success ? 'PASS' : 'FAIL'}  ${row.testCase?.description ?? '(no description)'}`);
  for (const c of components.filter((x) => !x.pass)) {
    const name =
      c.assertion?.type === 'llm-rubric'
        ? 'rubric'
        : String(c.assertion?.value ?? '').split(':').pop();
    console.log(`   x ${name}: ${String(c.reason).replace(/\s+/g, ' ').slice(0, 160)}`);
  }
}

const total = passed + failed;
console.log(
  `\nassertions ${total}  passed ${passed} (${total ? ((100 * passed) / total).toFixed(1) : '0'}%)  failed ${failed}`,
);
console.log('\ncheck                      pass fail');
[...tally.entries()]
  .sort((a, b) => b[1].fail - a[1].fail)
  .forEach(([k, v]) => console.log(k.padEnd(26), String(v.pass).padStart(4), String(v.fail).padStart(4)));
