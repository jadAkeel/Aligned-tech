# Production Readiness

Updated 2026-09-09. This file records the current release, not historical checks from earlier implementations.

## Implemented release scope

- 21 active comparable sneaker records with variants, licensed image provenance, and approved visual attributes.
- Supabase-backed catalogue, owner settings, atomic chat persistence, full transcripts, evaluations, reports, and feedback.
- Hybrid intent understanding: deterministic normalization/extraction remains authoritative for exact constraints and common Lebanese fast paths; a bounded Gemini call handles unfamiliar activity, collection, and no-fixed-budget meaning through strict closed-enum slots, field-level confidence/ambiguity gates, and verbatim customer-evidence checks.
- Progressive conversation context requires intended use, one EU size, explicit men/women/no-preference selection, and explicit maximum/no-fixed-budget selection before any general recommendation. It asks exactly one missing field per turn in that order, while named-product information and direct comparisons remain deliberate exceptions.
- Reconciliation persists resolved fields, applies explicit corrections/removals, keeps no-preference states resolved, clears negated activities, and asks rather than guessing on conflicts, malformed semantic output, or low confidence.
- Pending-question context resolves concise numeric replies without confusing Arabizi digits inside words for amounts. Deterministic no-match diagnosis relaxes one filter at a time, explains the verified budget or size blocker in customer language, and offers state-valid next actions instead of generic or counterproductive buttons.
- Hard candidate filters, structured Gemini recommendation generation with a complete claim ledger, deterministic claim/prose validation, scoring, and a fail-closed risk gate with a catalogue-only fallback.
- Conversation context for follow-ups, comparison references, off-topic feedback, unsupported footwear, store information, and prompt-injection handling.
- Gemini quota/configuration circuit breaker, bounded transient retry, request timeouts, and a verified-catalogue fallback response.
- Public customer experience, scoped login-free reports, and an owner-only operations dashboard protected by Supabase authentication.
- Warm responsive storefront, real-image product cards, contained chat scrolling, mobile navigation, focus states, reduced motion, loading/error/empty states, and dashboard/report evidence views.
- Optional comparison, image analysis with owner approval, advanced filters, derived dashboard summaries, and report feedback.

## Security boundaries reviewed in code

- No fixed report token or development owner password exists in production paths.
- Existing-conversation continuation and report creation require a conversation-bound HMAC capability.
- Report links store token hashes, map to one conversation, expire, and support revocation.
- Dashboard pages and conversation APIs require a server-verified Supabase session with `app_metadata.role === 'owner'`. Authentication is persisted in `HttpOnly`, `Secure` production cookies with `SameSite=Lax`; anonymous visitors are redirected to login and API callers receive 401, while authenticated non-owners receive 403. State-changing authenticated requests also reject cross-origin browser origins.
- All catalogue and settings mutations verify the same owner role on the server. Public catalogue and customer-safe assistant settings remain read-only; the internal system prompt is redacted from unauthenticated settings responses.
- User/model/settings payloads have schemas and length limits; semantic model output is strict JSON with closed enums, rejects unknown fields, and cannot apply a value unless its evidence is copied from a current or recent customer message; Gemini, service-role, and report secrets stay server-side.
- Owner presentation settings are sanitized and cannot weaken the immutable grounding policy.
- The default greeting asks only for intended use. A legacy or owner-configured greeting that requests multiple required profile fields at once is replaced at runtime, preserving the one-question progressive flow.
- Database calls use the Supabase client/RPC parameters; image fetches use an HTTPS host allowlist plus type, size, redirect, and timeout controls.
- Provider/database errors returned to clients are classified and do not include raw credential-bearing messages.
- CSP, `DENY` framing, MIME-sniff protection, referrer policy, permissions policy, and distributed endpoint rate limits are configured.

No review can honestly guarantee perfect language understanding, zero vulnerabilities, or zero hallucinations. Residual risks include unfamiliar spelling or idiom, an omitted structured claim, provider availability, stale owner-maintained store information, account compromise, and catalogue data entered incorrectly by an owner. Low-confidence semantics clarify instead of selecting products. Deterministic eligibility and claim validation plus local prose, price, product-ID, prompt, language, and medical guards limit what an LLM can put in front of the customer, and blocked drafts are replaced with catalogue-only prose; operational monitoring and human review remain required.

## Database deployment

`supabase/migrations/` and `supabase/seed.sql` are the only setup sources. The older generated all-in-one SQL bundle was removed because it could drift from append-only migrations.

Required deployment variables:

```text
GEMINI_API_KEY
GEMINI_MODEL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
APP_BASE_URL
REPORT_TOKEN_SECRET
```

## Final release gates

Run once after implementation:

```text
git diff --check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit --omit=dev
tracked-file secret scan
production client-bundle secret scan
Vercel production deployment
deployed health/catalogue/chat/dashboard/report smoke checks
```

## Current results

Final local verification for the intent-remediation release on 2026-09-09:

- `git diff --check`: passed (only Git CRLF normalization notices).
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: 24 files / 267 tests passed. The expanded suite includes 56 table-driven deterministic/profile cases and 20 mocked semantic-provider cases, including open-vocabulary collection/budget wording, evidence rejection, cross-turn recovery, stale special-intent protection, and correction precedence. Expected test-path logs record simulated provider and database failures; they are not test failures.
- `npm run build`: passed; Next.js generated all seven static pages and dynamic API routes.
- `npm run test:e2e`: 7 Playwright journeys passed. No UI source changed in this release; the existing responsive and keyboard-accessible journeys remain green.
- `npm audit --omit=dev`: 0 vulnerabilities.
- Exact local server-secret values and generic Gemini/OpenAI/Supabase secret prefixes were scanned across tracked files and production browser chunks: 0 matches.
- Local API smoke checks passed for both confirmed military-footwear phrases, Arabic/Arabizi running phrases, missing-size and missing-gender turns, the complete four-turn profile, full recommendation, no-match, prompt injection, and deterministic fallback. The configured Gemini account returned a quota-exhausted signal during the indirect-intent smoke; the request safely asked for use, returned no product, exposed only the classified provider code, and the subsequent complete profile used catalogue-only fallback.
- No UI component or style file changed, so no new UI-specific accessibility surface was introduced.

## Production deployment and smoke checks

Pre-deployment comparison on 2026-09-09 confirmed the existing production alias still had the old behavior: both `badi sebat 3askri` and `بدي صباط عسكري` fell through to a generic activity question, while `badi spadrine lal raked` returned two products without collecting size, gender, or budget. The prior production deployment was `dpl_SjTmWyfKAVswewcjgEMXYAgRScAz`.

Commit `93ce8315c4000bf02bb66442df9be86fcf94a5f6` was deployed as `dpl_EobFk3SBc252DwV6CcQ4yikvoGc2` and reached Vercel `READY` state. The release URL is `https://kicksguide-aligned-final-4cxheu4pe-jad12.vercel.app`, aliased to:

- `https://kicksguide-aligned-final.vercel.app/`
- Vercel production build: passed (compile, TypeScript, seven static pages, dynamic route generation, and deployment all completed successfully).
- `/api/health`: returned `ready`; `/api/catalog/products` returned 21 products from Supabase; `/api/settings` returned a successful public response without tested secret prefixes. `/api/dashboard/conversations` now requires an authenticated owner session and needs a fresh post-deployment smoke check.
- Both `badi sebat 3askri` and `بدي صباط عسكري` returned the military/combat scope response with zero products.
- The live four-turn flow asked only for EU size, then gender/collection preference, then budget, and recommended two eligible products only after `ma fi budget`. Every turn persisted with `shareForReview=false`.
- A complete one-turn profile recommended immediately; an under-$100 running request returned an honest no-match; and a prompt-injection request returned the fixed safe response with zero products.
- An unfamiliar indirect activity invoked semantic understanding. Gemini timed out in that live check, so the request safely returned the deterministic activity clarification with zero products and the classified `MODEL_TIMEOUT` code; no provider error detail was exposed.
- A conversation-bound report capability created a scoped report, and the generated report page returned HTTP 200. Capability and report tokens were redacted from smoke output.

The open-vocabulary slot follow-up was released in commit `6c8fe408829efa8e3b1e26940c2c7ecdffe88783`, with minimal-thinking and cold-start bounds in `8254263d188cd06f580d2f51ee01dd2fdac15bca` and `055d22abfdd7be087eb63ad3905aa4ac587b1a31`. Final code deployment `dpl_9cBDLvMnkXpsqMef9hZpGW1iH49w` reached `READY` and owns the production alias. A live `running size 42 lal madam` request applied semantic collection understanding and advanced directly to the budget question with zero products; `lal madam` is not a deterministic vocabulary entry. A subsequent combined unknown collection/no-budget smoke encountered `MODEL_QUOTA_EXHAUSTED` and safely asked for collection instead of guessing. The same full semantic prompt completed directly against the configured model in 1.9 seconds; provider quota and regional cold-start availability remain operational dependencies.

This live smoke check used no customer data and did not publish the test conversation to the owner dashboard.

## Remaining release dependencies

- The repository has no Git remote, and neither the GitHub CLI nor the independent browser session is authenticated. Creating the GitHub repository and pushing this release requires the owner to sign in and choose the repository visibility.
- `20260908000010_pin_gemini_model.sql` and `20260908000011_dashboard_overview_metrics.sql` still need to be recorded in the linked Supabase migration history. The application has a scalar-query fallback for overview metrics until `00011` is applied; the migration provides the optimized aggregate path.
- The original assessment PDF is not present in the repository or its parent workspace. Compliance was reviewed against `docs/REQUIREMENTS.md`, which states that it is the translated requirements record; direct PDF-to-build comparison remains unverified until the source PDF is supplied.
