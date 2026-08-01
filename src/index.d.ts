export interface PromptMeta {
  kind: 'train' | 'ai';
  category: string;
  description: string;
}

export interface PromptBundle {
  /** Release tag, or "dev" for a local build. Stamped at deploy time. */
  version: string;
  /**
   * Fingerprint of the gateway contract the gate validated this bundle against, stamped at
   * deploy time from the target's GET /prompt-contract. Empty in a committed or local build.
   */
  contractHash: string;
  generatedAt: string;
  train: Record<string, string>;
  ai: Record<string, string>;
  meta: Record<string, PromptMeta>;
}

declare const bundle: PromptBundle;
export default bundle;

export const version: string;
export const contractHash: string;
export const train: Record<string, string>;
export const ai: Record<string, string>;
export const meta: Record<string, PromptMeta>;
