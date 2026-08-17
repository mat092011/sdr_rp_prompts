/**
 * Rebuilds the message pair the gateway sends for POST /ai/sequences.
 *
 * Mirrors routes/ai/sequences.ts: system = sequences_system, user =
 * sequences_user_template with {{context}} and {{sequenceLength}}, plus the
 * language instruction appended when a non-English language is requested.
 */
const fs = require('fs');
const path = require('path');

const ARTIFACT = path.resolve(__dirname, '../generated/prompts.json');

/** Mirrors services/ai/language-instruction.ts sequenceLanguageInstruction(). */
function languageInstruction(language, name) {
  if (!language || language === 'en') return '';
  return `\n\nWrite every "subject" and "body" field entirely in ${name}, including the greeting/salutation (the opening "Hi <name>," line) and the sign-off/closing — do not leave the greeting or sign-off in English. Use natural, native-sounding ${name}; do not translate literally. Keep JSON keys, the "type" values, numbers, and proper nouns (people, companies, products) in English.`;
}

function buildContext(vars) {
  return [
    `Prospect: ${vars.prospectName}, ${vars.prospectTitle} at ${vars.prospectCompany}`,
    vars.signal ? `Trigger/Signal: ${vars.signal}` : 'Trigger/Signal: none supplied.',
    vars.whyNow ? `Why now: ${vars.whyNow}` : '',
    vars.doesNotProve ? `DO NOT CLAIM: ${vars.doesNotProve}` : '',
    vars.capabilityLabel
      ? `Product capability to reference (the ONLY one you may claim): ${vars.capabilityLabel}`
      : '',
    vars.capabilityDoes ? `What the product does: ${vars.capabilityDoes}` : '',
    vars.notSupported ? `NOT SUPPORTED: ${vars.notSupported}` : '',
    vars.socialProof ? `Social proof to use: ${vars.socialProof}` : '',
    vars.senderName
      ? `Sender: ${vars.senderName}${vars.senderTitle ? `, ${vars.senderTitle}` : ''}`
      : '',
    vars.productName ? `Product: ${vars.productName}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

module.exports = async function ({ vars }) {
  const ai = JSON.parse(fs.readFileSync(ARTIFACT, 'utf8')).ai;

  const user =
    ai.sequences_user_template
      .replace('{{context}}', buildContext(vars))
      .replace(/\{\{sequenceLength\}\}/g, String(vars.sequenceLength)) +
    languageInstruction(vars.language, vars.languageName);

  return [
    { role: 'system', content: ai.sequences_system },
    { role: 'user', content: user },
  ];
};
