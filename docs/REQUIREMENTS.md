# Requirements and Traceability

## Source Handling

The source PDF is a client-style assessment brief. This document translates it into implementation requirements and delivery evidence.

## Required Core

| ID | Requirement | Planned evidence |
| --- | --- | --- |
| R-001 | Choose one industry with 15-30 genuinely comparable products. | 21 sneakers across seven use groups. |
| R-002 | Every product has picture, name, description, price, and relevant attributes. | Seed validation plus catalogue UI. |
| R-003 | A non-developer owner can manage the catalogue. | Protected owner CRUD, image provenance management, and editable assistant settings behind owner authentication. |
| R-004 | Product images are useful to the assistant, not decoration. | Stored visual attributes linked to image provenance; optional Gemini extraction. |
| R-005 | Customer chat accepts Arabizi, Arabic script, English, and mixtures. | Fixed multilingual test corpus and E2E flows. |
| R-006 | Assistant replies in natural Arabizi. | Lebanese Arabizi style guide, examples, and human review set. |
| R-007 | Recommendations name catalogue products and explain why. | Structured recommendation schema with evidence-backed reasons. |
| R-008 | Every product claim comes from the catalogue. | Claim validator and evidence records. |
| R-009 | No-match behavior is honest and invents nothing. | Deterministic no-candidate branch and adversarial tests. |
| R-010 | Every assistant answer has accuracy and hallucination-risk scores. | Stored evaluation row and dashboard display. |
| R-011 | High-risk answers are flagged and have a production handling policy. | Risk gate, blocked response, safe fallback, and dashboard flag. |
| R-012 | Dashboard lists conversations and opens each in full. | Owner-only dashboard shows full customer transcripts after server-side role verification. |
| R-013 | Dashboard shows per-message and conversation-average scores. | Aggregated database query and UI. |
| R-014 | Dashboard lets an owner manage products and assess assistant behavior at a glance. | Authenticated health summary, flags, catalogue management, and assistant settings. |
| R-015 | Conversation-end link opens one conversation's report without login. | Opaque token, scoped server lookup, revocation, authorization tests. |
| R-016 | Report shows request summary, recommended products/reasons, scores, and rating when present. | Report-page E2E test. |
| R-017 | Application is publicly reachable on Vercel without login to view. | The customer application and scoped conversation reports remain public; the production-style operations dashboard intentionally requires owner login. |
| R-018 | API keys stay out of the browser and repository. | Server-only imports, environment validation, secret scan, bundle inspection. System prompts remain protected from public callers. |
| R-019 | Assistant behavior/personality is owner-configurable where a client would change it. | `assistant_settings` record and authenticated owner UI. Public settings reads expose only customer-safe fields with the prompt redacted. |
| R-020 | README explains category, setup, data, scoring, next steps, cost at 1,000 conversations/day, and honest limits. | Final submission checklist. |
| R-021 | AI coding tools and their usage are disclosed. | README disclosure based on actual history. |
| R-022 | General recommendations require progressively resolved use, EU size, men/women/no-preference collection choice, and budget/no-fixed-budget fields. `unisex` is not a customer-facing or accepted preference. | Deterministic conversation-state merge and table-driven single-question slot tests. |
| R-023 | Unfamiliar Lebanese Arabic/Arabizi activity, collection, and no-fixed-budget wording degrades safely without requiring an exhaustive dictionary or giving model output authority over catalogue eligibility. | Closed-enum semantic slots, verbatim customer-evidence checks, field-level confidence/ambiguity gates, deterministic reconciliation, provider-failure tests, and exact candidate filters. |
| R-024 | Concise follow-ups and no-match recovery behave like a competent salesperson: a single numeric answer is resolved from the pending field, and an unavailable exact match explains the verified blocker and offers only useful next actions. | Multi-turn conversation corpus, all 24 profile-field arrival orders, a 252-case multilingual profile matrix, context-number disambiguation tests, deterministic one-constraint relaxation, and API refinement assertions. |

## Optional or Ambiguous Items

- The brief lists product comparison as assistant behavior and later calls the comparison feature optional. Treat comparison as first optional work after a complete core.
- Basic image usefulness is required. Live or advanced image understanding beyond stored visual attributes is optional.
- The public report link is required. The feedback form itself is optional in the core/optional list.
- Aggregate analytics are optional; message and conversation score visibility are required.

## Product-specific Constraints

- Do not recommend unavailable sizes or archived products.
- Do not infer cushioning, weight, waterproofing, or support from a photo.
- Do not claim a sneaker prevents pain or injury.
- Fit language must be cautious: "likely suitable based on the listed fit" rather than a guarantee.
- Cross-group comparisons must explain differing intended use instead of declaring a universal winner.
