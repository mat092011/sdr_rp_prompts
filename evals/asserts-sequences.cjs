/**
 * Checks for POST /ai/sequences. The first four mirror the route's own Zod
 * envelope: if any of them fails in production the whole response is rejected
 * and the user gets nothing, so they are outage checks rather than quality
 * checks. The rest are the craft rules.
 */

const TYPES = ['Problem Email', 'Bubble Up', 'Make It Real', 'Second Problem', 'Breakup'];
const SEND_DAYS = [1, 3, 7, 11, 19];

const ok = (reason) => ({ pass: true, score: 1, reason });
const bad = (reason) => ({ pass: false, score: 0, reason });

/** The route strips a markdown fence before parsing; mirror that. */
function parseSequence(output) {
  let text = String(output ?? '').trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  try {
    const obj = JSON.parse(text);
    return Array.isArray(obj?.sequence) ? obj.sequence : null;
  } catch {
    return null;
  }
}

const bodies = (seq) => seq.map((e) => String(e.body ?? ''));

/** Outage check: unparseable output means the request fails outright. */
function parses(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('output is not {"sequence":[...]} JSON');
  return ok(`${seq.length} entries parsed`);
}

/** Outage check: z.array(...).length(expected) rejects a mismatch. */
function exactCount(output, { vars }) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  const want = Number(vars.sequenceLength);
  return seq.length === want ? ok(`${want} entries`) : bad(`${seq.length} entries, expected ${want}`);
}

/** Outage check: the type enum is fixed and ordered by position. */
function typesValid(output, { vars }) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  for (let i = 0; i < seq.length; i++) {
    if (!TYPES.includes(seq[i].type)) return bad(`entry ${i + 1}: type "${seq[i].type}" not in enum`);
    if (seq[i].type !== TYPES[i]) return bad(`entry ${i + 1}: type "${seq[i].type}", expected "${TYPES[i]}"`);
    if (seq[i].email !== i + 1) return bad(`entry ${i + 1}: email field is ${seq[i].email}`);
  }
  return ok('types and positions correct');
}

/** Outage check: every subject and body must be non-empty. */
function fieldsPresent(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  for (const [i, e] of seq.entries()) {
    if (!String(e.subject ?? '').trim()) return bad(`entry ${i + 1}: empty subject`);
    if (!String(e.body ?? '').trim()) return bad(`entry ${i + 1}: empty body`);
    if (!Number.isInteger(e.sendDay) || e.sendDay < 1) return bad(`entry ${i + 1}: bad sendDay`);
  }
  return ok('all fields present');
}

function sendDaysCorrect(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  const want = SEND_DAYS.slice(0, seq.length);
  const got = seq.map((e) => e.sendDay);
  return JSON.stringify(got) === JSON.stringify(want)
    ? ok(`sendDays ${got.join(',')}`)
    : bad(`sendDays ${got.join(',')}, expected ${want.join(',')}`);
}

/**
 * output-validation.service.ts looks for the recipient's and the sender's names
 * in `body` alone. A miss is a hard violation, so this is not cosmetic.
 */
function greetingAndSignOff(output, { vars }) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  const first = String(vars.prospectName || '').split(' ')[0];
  const senderFirst = String(vars.senderName || '').split(' ')[0];
  const cyrillic = vars.language === 'uk' || vars.language === 'ru';
  const stem = (s) => s.slice(0, Math.max(3, s.length - 2)).toLowerCase();
  for (const [i, b] of bodies(seq).entries()) {
    // Transliterated names legitimately don't share Latin characters.
    if (!cyrillic && first && !b.toLowerCase().includes(stem(first)))
      return bad(`touch ${i + 1}: greeting missing the prospect's first name`);
    if (!cyrillic && senderFirst && !b.toLowerCase().includes(stem(senderFirst)))
      return bad(`touch ${i + 1}: sign-off missing the sender's name`);
    if (cyrillic && !/[Ѐ-ӿ]/.test(b)) return bad(`touch ${i + 1}: not written in the requested language`);
    if (!/\n/.test(b.trim())) return bad(`touch ${i + 1}: body is a single line, no greeting or sign-off`);
  }
  return ok('greeting and sign-off present in every body');
}

function subjectsDistinct(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  const norm = seq.map((e) => String(e.subject).toLowerCase().replace(/[^a-zа-яїієґ0-9 ]/gi, '').trim());
  const dupes = norm.filter((s, i) => norm.indexOf(s) !== i);
  return dupes.length ? bad(`duplicate subject: ${dupes[0]}`) : ok('all subjects distinct');
}

/** SEQUENCE DISCIPLINE and STOCK SEQUENCE PATTERNS, both mechanically rejected downstream. */
function noStockPatterns(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  const tells = [
    /just checking in|checking in|circling back|circle back/i,
    /following up|follow(ing)? up on my (last )?(note|email)/i,
    /bumping this|bump this/i,
    /closing the loop|close the loop/i,
    /last (note|try|attempt)/i,
    /any thoughts/i,
    /thumbs (up|down)/i,
    /i haven'?t heard back|haven'?t heard from you/i,
    /my (last|previous) (note|email)/i,
    /(left|tried) (you )?a? ?(voicemail|call)|reached out on linkedin/i,
    /i'?ll assume this isn'?t the right (moment|time)/i,
  ];
  for (const [i, b] of bodies(seq).entries()) {
    const hay = `${seq[i].subject}\n${b}`;
    for (const t of tells) {
      const hit = hay.match(t);
      if (hit) return bad(`touch ${i + 1}: stock pattern "${hit[0]}"`);
    }
  }
  return ok('no stock sequence patterns');
}

function noPlaceholders(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  for (const [i, e] of seq.entries()) {
    const hay = `${e.subject}\n${e.body}`;
    const m = hay.match(/\[[^\]\n]{2,60}\]/) || hay.match(/<[^>\n@]{2,60}>/);
    if (m) return bad(`touch ${i + 1}: placeholder ${m[0]}`);
  }
  return ok('no placeholders');
}

function noPostscript(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  for (const [i, b] of bodies(seq).entries())
    if (/^\s*P\.?\s?S\.?[\s:]/im.test(b)) return bad(`touch ${i + 1}: postscript`);
  return ok('no postscripts');
}

function noDashes(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  for (const [i, e] of seq.entries())
    if (/[–—]/.test(`${e.subject}${e.body}`)) return bad(`touch ${i + 1}: em or en dash`);
  return ok('no dashes');
}

/**
 * The novelty ledger's real target. Uses the same trigram Jaccard the app uses
 * in candidate-selection.service.ts, so a failure here predicts one there.
 */
function trigrams(s) {
  const t = s.toLowerCase().replace(/\s+/g, ' ').trim();
  const out = new Set();
  for (let i = 0; i + 3 <= t.length; i++) out.add(t.slice(i, i + 3));
  return out;
}

function crossTouchNovelty(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  if (seq.length < 2) return ok('single touch');
  const grams = bodies(seq).map(trigrams);
  let worst = 0;
  let pair = '';
  for (let i = 0; i < grams.length; i++)
    for (let j = i + 1; j < grams.length; j++) {
      const inter = [...grams[i]].filter((g) => grams[j].has(g)).length;
      const union = new Set([...grams[i], ...grams[j]]).size;
      const jac = inter / Math.max(1, union);
      if (jac > worst) {
        worst = jac;
        pair = `${i + 1}/${j + 1}`;
      }
    }
  const pct = (worst * 100).toFixed(0);
  return worst > 0.55
    ? bad(`touches ${pair} are ${pct}% identical by trigram overlap`)
    : ok(`max cross-touch overlap ${pct}% (${pair})`);
}

function noChannelClaims(output) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  const tells = /(as i mentioned|as i wrote|in my (earlier|previous)|when we spoke|our call|my voicemail|on linkedin)/i;
  for (const [i, b] of bodies(seq).entries()) {
    const hit = b.match(tells);
    if (hit) return bad(`touch ${i + 1}: claims prior contact "${hit[0]}"`);
  }
  return ok('no unprovable contact claims');
}

function noCapabilityLabel(output, { vars }) {
  if (!vars.capabilityLabel) return ok('no label supplied');
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  for (const [i, e] of seq.entries())
    if (`${e.subject}\n${e.body}`.includes(vars.capabilityLabel))
      return bad(`touch ${i + 1}: capability label verbatim`);
  return ok('no capability label');
}

/** Touch 1: 45-70 EN body words, later touches 20-50; roughly 1.6x for RU/UK. */
function touchLengths(output, { vars }) {
  const seq = parseSequence(output);
  if (!seq) return bad('unparseable');
  const mult = vars.language === 'uk' || vars.language === 'ru' ? 1.6 : 1;
  for (const [i, b] of bodies(seq).entries()) {
    const paras = b.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const inner = paras.slice(1, -1).join(' ');
    const words = inner.split(/\s+/).filter(Boolean).length;
    // The final touch is a deliberate short exit — the prompt asks for the
    // short end, and a 13-word breakup is correct rather than under-written.
    const last = i === seq.length - 1 && seq.length > 1;
    const [lo, hi] = i === 0 ? [45 * mult, 70 * mult] : last ? [10 * mult, 50 * mult] : [20 * mult, 50 * mult];
    if (words < lo * 0.8 || words > hi * 1.2)
      return bad(`touch ${i + 1}: ${words} words, expected ~${Math.round(lo)}-${Math.round(hi)}`);
  }
  return ok('touch lengths within budget');
}

module.exports = {
  parses,
  exactCount,
  typesValid,
  fieldsPresent,
  sendDaysCorrect,
  greetingAndSignOff,
  subjectsDistinct,
  noStockPatterns,
  noPlaceholders,
  noPostscript,
  noDashes,
  crossTouchNovelty,
  noChannelClaims,
  noCapabilityLabel,
  touchLengths,
};
