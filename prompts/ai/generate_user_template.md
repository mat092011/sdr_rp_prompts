---
key: "generate_user_template"
kind: "ai"
category: "generate"
description: "User template for /ai/generate-emails. Placeholders: {{context}}, {{frameworkInstruction}}."
---
{{context}}

TENANT CONTEXT - PRIVATE PRODUCT REFERENCE
{{tenantContext}}
END TENANT CONTEXT

{{frameworkInstruction}}

Use the request exactly as supplied.

- Tenant context may establish the product name and supported capabilities. It is not social proof.
- Do not copy tenant metrics, customer claims, results, comparisons, or marketing phrases unless the same fact is separately supplied in SIGNAL or SOCIAL PROOF.
- Social proof may establish a product capability when it explicitly says the product was used for that action. Keep that capability no broader than the proof.
- Blank signal means no signal. Blank social proof means no proof.
- Omit any signal or proof that does not belong to the same buyer-owned workflow as the selected capability and CTA.
- When a prospect name is supplied, every greeting must use its first word. "Hi there," is forbidden.
- Return only the requested final email or five-email Framework D sequence.
