export interface PromptMeta {
  kind: 'train' | 'ai';
  category: string;
  description: string;
}

export interface PromptBundle {
  /** Release tag, or "dev" for a local build. */
  version: string;
  /** Shape version of contract/contract.json this bundle was built against. */
  contractVersion: number;
  generatedAt: string;
  train: Record<string, string>;
  ai: Record<string, string>;
  meta: Record<string, PromptMeta>;
}

declare const bundle: PromptBundle;
export default bundle;

export const version: string;
export const contractVersion: number;
export const train: Record<string, string>;
export const ai: Record<string, string>;
export const meta: Record<string, PromptMeta>;
