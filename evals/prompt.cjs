/**
 * Builds the exact message pair the gateway sends for POST /ai/generate-emails.
 *
 * The prompt texts are read from the prompts repo's built artifact rather than
 * copied here, so the eval always grades what a deploy would actually ship. Run
 * `bun run build` in sdr_rp_prompts after editing a prompt, or this grades the
 * previous version and silently reports the wrong thing.
 */
const fs = require('fs');
const path = require('path');

const ARTIFACT = path.resolve(__dirname, '../generated/prompts.json');

function loadPrompts() {
  const raw = JSON.parse(fs.readFileSync(ARTIFACT, 'utf8'));
  return raw.ai;
}

/** Mirrors gateway/src/services/generation-evidence.service.ts buildContextLines(). */
function buildContext(vars) {
  return [
    `Prospect: ${vars.prospectName}, ${vars.prospectTitle} at ${vars.prospectCompany}`,
    vars.buyerSegment ? `Buyer segment: ${vars.buyerSegment}` : '',
    vars.signal ? `Trigger/Signal: ${vars.signal}` : 'Trigger/Signal: none supplied.',
    !vars.signal
      ? 'NO EVENT WAS SUPPLIED. Do not state or imply that anything happened at their company, do not describe a situation they are in, and do not give a reason this moment is timely. Write role-level relevance only, from the recipient\'s title.'
      : '',
    vars.whyNow ? `Why now: ${vars.whyNow}` : '',
    vars.doesNotProve ? `DO NOT CLAIM: ${vars.doesNotProve}` : '',
    vars.capabilityLabel
      ? `Product capability to reference (the ONLY one you may claim): ${vars.capabilityLabel}`
      : '',
    vars.capabilityDoes ? `What the product does: ${vars.capabilityDoes}` : '',
    vars.capabilityGet ? `What they get: ${vars.capabilityGet}` : '',
    vars.notSupported ? `NOT SUPPORTED: ${vars.notSupported}` : '',
    vars.socialProof ? `Social proof to use: ${vars.socialProof}` : '',
    vars.senderName
      ? `Sender: ${vars.senderName}${vars.senderTitle ? `, ${vars.senderTitle}` : ''}`
      : '',
    vars.productName ? `Product: ${vars.productName}` : '',
    vars.productDescription ? `What it does: ${vars.productDescription}` : '',
    vars.outputLanguage ? `Output language: ${vars.outputLanguage}` : '',
    vars.capabilityLabel
      ? 'REQUIRED: one plain sentence stating what the product does for them, in the words above. Describing their situation without naming the offer is a failed email, however well observed it is.'
      : '',
    vars.evidenceLevel === 'high'
      ? 'CTA: the evidence supports a concrete next step. One specific, small ask is allowed.'
      : vars.evidenceLevel === 'medium'
        ? 'CTA: ask whether this is relevant to them. Do not propose a meeting, a call, or a time.'
        : 'CTA: the evidence is thin. Ask one low-effort question that lets them say no easily, and ask for nothing else.',
  ]
    .filter(Boolean)
    .join('\n');
}

module.exports = async function ({ vars }) {
  const ai = loadPrompts();
  const framework = ai[`generate_framework_${vars.framework || 'a'}`];

  const user = ai.generate_user_template
    .replace('{{context}}', buildContext(vars))
    .replace('{{frameworkInstruction}}', framework);

  return [
    { role: 'system', content: ai.generate_system },
    { role: 'user', content: user },
  ];
};
