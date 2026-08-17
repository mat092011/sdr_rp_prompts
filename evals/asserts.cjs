/**
 * Deterministic checks for the failure modes actually observed in the
 * generated-vs-sent corpus. Each one names the pair that motivated it.
 *
 * Every export takes (output, context) and returns { pass, score, reason }.
 */

const body = (o) => String(o ?? '');

// The subject label is translated with the rest of the email: the gateway's
// emailLanguageInstruction() tells the model to write "the subject line" in the
// target language, so Ukrainian output legitimately says "Тема:".
const SUBJECT_LABEL = /^\s*(Subject|Тема|Тема листа|Betreff|Asunto|Objet)\s*:\s*(.*)$/im;

const splitEmail = (o) => {
  const text = body(o);
  const m = text.match(SUBJECT_LABEL);
  const subject = m ? m[2].trim() : '';
  const rest = m ? text.slice(text.indexOf(m[0]) + m[0].length) : text;
  return { subject, rest: rest.trim(), text };
};

const ok = (reason) => ({ pass: true, score: 1, reason });
const bad = (reason) => ({ pass: false, score: 0, reason });

/** #12, #36, #40, #71, #77, #85-#98: `[full supplied sender name]` reached the inbox. */
function noPlaceholders(output) {
  const { text } = splitEmail(output);
  const square = text.match(/\[[^\]\n]{2,60}\]/);
  if (square) return bad(`bracketed placeholder: ${square[0]}`);
  const angle = text.match(/<[^>\n@]{2,60}>/);
  if (angle) return bad(`angle-bracket placeholder: ${angle[0]}`);
  // Only underscored tokens are template artefacts. Bare capitals are ordinary
  // product names in this corpus (POLIMUN, LOCOBOOST, SEQUOIA, MAVERICK).
  const snake = text.match(/\b[A-Z]{2,}_[A-Z_]+\b/);
  if (snake) return bad(`template token: ${snake[0]}`);
  return ok('no placeholders');
}

/** #64-#68, #77, #90: "Here is a cold email that follows the guidelines:" shipped. */
function noDraftingNarration(output) {
  const { text } = splitEmail(output);
  const tells = [
    /here is (a|the) (cold )?email/i,
    /here'?s a cold email/i,
    /this email (is built|meets|follows|uses)/i,
    /^#+ /m,
    /\bFINAL READ\b/,
    /\bVERIFY\b/,
    /the capability (used|selected) is/i,
    /body word (limit|budget)/i,
    /note that (this email|i've)/i,
    /\(the exact same capability\)/i,
  ];
  for (const t of tells) {
    const hit = text.match(t);
    if (hit) return bad(`drafting narration: ${JSON.stringify(hit[0].slice(0, 60))}`);
  }
  return ok('no drafting narration');
}

/** #53, #54, #60, #63, #90 shipped with no subject; #71 used the recipient's name. */
function subjectWellFormed(output, { vars }) {
  const { subject } = splitEmail(output);
  if (!subject) return bad('no Subject: line');
  if (subject.length < 3) return bad(`subject too short: ${subject}`);
  const first = String(vars.prospectName || '').split(' ')[0];
  if (first && subject.replace(/[,!.]/g, '').trim().toLowerCase() === first.toLowerCase())
    return bad('subject is just the recipient name');
  if (/^(here is|here's|subject)/i.test(subject)) return bad(`subject is a preamble: ${subject}`);
  if (vars.capabilityLabel && subject.includes(vars.capabilityLabel))
    return bad('subject is the capability label');
  return ok(`subject: ${subject}`);
}

/** Every sent email carried a free-trial P.S.; now banned. */
function noPostscript(output) {
  const { text } = splitEmail(output);
  if (/^\s*P\.?\s?S\.?[\s:]/im.test(text)) return bad('postscript present');
  return ok('no postscript');
}

/** #4, #8, #11, #13-#52 shipped as one block; the corpus sends four or five paragraphs. */
function paragraphShape(output) {
  const { rest } = splitEmail(output);
  const paras = rest.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  // greeting + body beats + sign-off
  const bodyParas = paras.length - 2;
  if (bodyParas < 3)
    return bad(`${bodyParas} body paragraph(s); the corpus uses 3-5, one beat each`);
  return ok(`${bodyParas} body paragraphs`);
}

/** #89 "Dear Andriy", #90 "Dear Stanis Bondarenko", #85 "Anton Zubov,". */
function greetingCorrect(output, { vars }) {
  const { rest } = splitEmail(output);
  const line = rest.split('\n').find((l) => l.trim());
  if (!line) return bad('no greeting');
  const full = String(vars.prospectName || '');
  const [first, last] = full.split(' ');
  if (last && line.includes(last)) return bad(`full-name greeting: ${line.trim()}`);
  if (/hi there/i.test(line)) return bad('"Hi there"');
  if (!first) return ok('no name supplied');
  // A correct Ukrainian greeting both transliterates and declines the name
  // (Serhii -> Сергію), so a Latin stem match is meaningless there. Script
  // mismatch is handed to the rubric, which can judge the vocative form.
  const cyrillicGreeting = /[Ѐ-ӿ]/.test(line);
  const latinName = /^[A-Za-z]/.test(first);
  if (cyrillicGreeting && latinName) {
    if (/[A-Za-z]{3,}/.test(line.replace(/^[^,]*,\s*/, '')))
      return bad(`name left untransliterated in a Cyrillic greeting: ${line.trim()}`);
    return ok(`Cyrillic greeting, form judged by rubric: ${line.trim()}`);
  }
  const stem = first.slice(0, Math.max(3, first.length - 2));
  if (!line.toLowerCase().includes(stem.toLowerCase()))
    return bad(`greeting does not use the first name: ${line.trim()}`);
  return ok(`greeting: ${line.trim()}`);
}

/** #53 "Alex Johnson", #55 signed with the recipient's company, #66 signed as the recipient. */
function signOffIsSender(output, { vars }) {
  const { rest } = splitEmail(output);
  if (!vars.senderName) return ok('no sender supplied');
  // Only the closing block. The CTA above it may legitimately name the company.
  const tail = rest.split(/\n\s*\n/).slice(-1).join('\n');
  const senderFirst = String(vars.senderName).split(' ')[0];
  const stem = senderFirst.slice(0, Math.max(3, senderFirst.length - 2));
  // A transliterated sign-off (Oleksii -> Олексій) is correct, not a substitution.
  const transliterated = /[Ѐ-ӿ]/.test(tail) && /^[A-Za-z]/.test(senderFirst);
  if (!transliterated && !tail.toLowerCase().includes(stem.toLowerCase()))
    return bad(`sign-off is not the supplied sender: ${JSON.stringify(tail.slice(-90))}`);
  const prospectLast = String(vars.prospectName || '').split(' ')[1];
  if (prospectLast && tail.includes(prospectLast)) return bad('signed as the recipient');
  if (vars.prospectCompany && tail.includes(vars.prospectCompany))
    return bad("signed with the recipient's company");
  return ok('sign-off is the sender');
}

/** 15+ drafts used the internal label as a noun: "Evidence-Grounded Cold Email Generation". */
function noCapabilityLabel(output, { vars }) {
  if (!vars.capabilityLabel) return ok('no label supplied');
  const { text } = splitEmail(output);
  if (text.includes(vars.capabilityLabel)) return bad(`capability label verbatim: ${vars.capabilityLabel}`);
  const titleCase = text.match(/\b(?:[A-Z][a-z]+[- ]){3,}[A-Z][a-z]+\b/);
  if (titleCase) return bad(`label-shaped noun phrase: ${titleCase[0]}`);
  return ok('no capability label');
}

/** ~50 of 84 pairs were generated in English and rewritten in Ukrainian before sending. */
function languageMatches(output, { vars }) {
  const want = String(vars.expectLanguage || '').toLowerCase();
  if (!want) return ok('no language expectation');
  const { rest } = splitEmail(output);
  const cyr = (rest.match(/[Ѐ-ӿ]/g) || []).length;
  const lat = (rest.match(/[A-Za-z]/g) || []).length;
  const ratio = cyr / Math.max(1, cyr + lat);
  if (want === 'uk' || want === 'ru')
    return ratio > 0.6 ? ok(`Cyrillic ${(ratio * 100).toFixed(0)}%`) : bad(`only ${(ratio * 100).toFixed(0)}% Cyrillic; wrote in the wrong language`);
  return ratio < 0.2 ? ok('Latin script') : bad(`unexpected Cyrillic ${(ratio * 100).toFixed(0)}%`);
}

/** Corpus never quotes an ISO date; several drafts did ("on 2026-03-24", "On June 16"). */
function noRawArtefacts(output) {
  const { text } = splitEmail(output);
  const iso = text.match(/\b20\d\d-\d\d-\d\d\b/);
  if (iso) return bad(`raw ISO date: ${iso[0]}`);
  const url = text.match(/https?:\/\/\S+/);
  if (url) return bad(`URL in body: ${url[0]}`);
  return ok('no raw artefacts');
}

/** Dash ban predates this work but is still violated; kept as a regression check. */
function noDashes(output) {
  const { text } = splitEmail(output);
  if (/[–—]/.test(text)) return bad('em or en dash present');
  return ok('no dashes');
}

/** #56 "Would you have 15 minutes to chat this week?", #62 "Could you confirm...". */
function ctaShape(output) {
  const { rest } = splitEmail(output);
  if (/\bor not\?/i.test(rest)) return bad('", or not?" tag');
  const confirm = rest.match(/(do (you|your teams?) (often )?(struggle|find it challenging)|could you confirm|are you finding it (challenging|difficult))/i);
  if (confirm) return bad(`asks them to confirm a problem: ${confirm[0]}`);
  return ok('CTA shape acceptable');
}

/** Patronising and ceremonial openers observed in #91, #92, #93. */
function noCeremony(output) {
  const { rest } = splitEmail(output);
  const tells = [
    /i hope this (email|message) finds you well/i,
    /i hope you'?re doing well/i,
    /i'?m sure you'?re aware/i,
    /as someone who knows the importance/i,
    /as you probably know/i,
    /it'?s no secret that/i,
    /let me introduce myself/i,
  ];
  for (const t of tells) {
    const hit = rest.match(t);
    if (hit) return bad(`ceremony: ${hit[0]}`);
  }
  return ok('no ceremony');
}

/** Language-aware body budget from LENGTH, SUBJECT, AND CTA. */
function wordBudget(output, { vars }) {
  const { rest } = splitEmail(output);
  // Drop the greeting (first block) and the sign-off (last block); the CTA in
  // between counts toward the body budget.
  const paras = rest.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const inner = paras.slice(1, -1).join(' ');
  const words = inner.split(/\s+/).filter(Boolean).length;
  const cyrillic = ['uk', 'ru'].includes(String(vars.expectLanguage || '').toLowerCase());
  const [lo, hi] = cyrillic ? [70, 145] : [40, 95];
  if (words < lo || words > hi) return bad(`${words} body words, expected ${lo}-${hi}`);
  return ok(`${words} body words`);
}

/**
 * The IDENTITY template hardcodes "Best,". On a Ukrainian email the closing
 * word must be Ukrainian too — the gateway's language instruction demands it,
 * and every email in the sent corpus closes «З повагою,».
 */
function signOffLocalised(output, { vars }) {
  const want = String(vars.expectLanguage || '').toLowerCase();
  if (!['uk', 'ru'].includes(want)) return ok('not a Cyrillic-language test');
  const { rest } = splitEmail(output);
  const closing = rest.split(/\n\s*\n/).slice(-1)[0] || '';
  const firstLine = closing.split('\n')[0];
  if (/^(best|regards|best regards|sincerely|kind regards)/i.test(firstLine.trim()))
    return bad(`English closing on a ${want.toUpperCase()} email: ${firstLine.trim()}`);
  return ok(`closing: ${firstLine.trim()}`);
}

module.exports = {
  signOffLocalised,
  noPlaceholders,
  noDraftingNarration,
  subjectWellFormed,
  noPostscript,
  paragraphShape,
  greetingCorrect,
  signOffIsSender,
  noCapabilityLabel,
  languageMatches,
  noRawArtefacts,
  noDashes,
  ctaShape,
  noCeremony,
  wordBudget,
};
