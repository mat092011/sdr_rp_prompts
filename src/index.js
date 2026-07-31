// Hand-written and stable on purpose: the consumer must need no build step.
//
// `bun install --frozen-lockfile` on the production server does not run this package's `prepare`
// script reliably, so nothing here may depend on a build having happened at install time.
// generated/prompts.json is committed; this file only re-exports it.
import bundle from '../generated/prompts.json' with { type: 'json' };

export default bundle;
export const { version, contractVersion, train, ai, meta } = bundle;
