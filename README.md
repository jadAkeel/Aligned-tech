# KicksGuide

KicksGuide is a sneaker catalogue and Lebanese Arabizi shopping assistant built for the Aligned Tech assessment. It is publicly available at [kicksguide-aligned-final.vercel.app](https://kicksguide-aligned-final.vercel.app/).

## Product

- 21 fictional sneaker models across road running, walking, training, lifestyle, trail, basketball, and skate/retro categories
- Real Pexels photography with photographer, source, and licence provenance
- Search, filters, product details, stock by EU size, and side-by-side comparison
- Mixed Arabizi, Arabic-script, English, and code-switched customer input
- Lebanese Arabizi answers grounded in the live catalogue
- Owner-only operations dashboard protected by Supabase authentication
- Login-free conversation reports protected by scoped, expiring tokens

Product names and specifications are fictional assessment data. The photography is real and licensed.

## How recommendations are grounded

1. Validate and limit the request.
2. Normalize Arabic/Arabizi spelling and deterministically extract explicit size, budget/no-budget, gender/no-preference, product, colour, feature, exclusion, correction, and removal facts.
3. When a meaning-bearing slot is due, ask Gemini for narrow structured intent, activity, collection, and no-fixed-budget semantics. Every non-null value uses a closed enum, field-level confidence/ambiguity, and a verbatim evidence span from a customer message. It cannot supply product IDs, sizes, numeric budgets, or catalogue facts.
4. Reconcile the current turn with persisted conversation state. Explicit deterministic facts win; conflicts or low-confidence semantics produce one clarification.
5. Require general recommendation fields in this order: intended use, one EU size, men/women/no-preference collection choice, then maximum budget or an explicit no-fixed-budget choice. `unisex` is not offered or accepted as a customer preference.
6. Load active products and in-stock variants from Supabase, then filter and rank eligibility deterministically.
7. Ask Gemini for structured recommendation prose using only those eligible candidates.
8. Validate product IDs, facts, visual attributes, safety language, and prompt leakage.
9. Score the result and block or replace unsafe output before display.
10. Persist the conversation, resolved constraints and their deterministic/semantic source metadata, recommendation evidence, scores, model metadata, and latency.

No unvalidated model prose is streamed to the customer. If semantic understanding is unavailable, invalid, ambiguous, or low-confidence, the server keeps deterministic facts and asks the next safe clarification. If recommendation generation is unavailable or fails validation, the server builds a response directly from verified catalogue records. Specific named-product information and direct comparisons may bypass the four-slot profile because they do not ask the assistant to select a general recommendation.

Short replies are interpreted in the context of the single pending question. For example, `42` answers the size question while `80`, `fini edfa3 80`, or `فيني ادفع ٨٠` answer the budget question without requiring a fixed phrase. Arabizi digits embedded inside words such as `3` in `edfa3` are not treated as amounts. When strict filters return no product, the server checks one relaxation at a time against the same live catalogue and explains the exact blocker. A budget gap names the closest valid size/use option and its verified price, but does not present that over-budget item as a recommendation until the customer accepts the new budget.

## Scoring

```text
grounding = supported factual weight / total factual weight
constraint_fit = satisfied requested-constraint weight / applicable weight
completeness = addressed response requirements / expected requirements

accuracy = round(100 * (
  0.60 * grounding +
  0.25 * constraint_fit +
  0.15 * completeness
))

hallucination_risk = round(100 * min(1,
  0.45 * unsupported_ratio +
  0.45 * contradiction_ratio +
  0.35 * critical_penalty
))
```

Risk scores from 0-15 may display. Scores from 16-39 get one correction attempt. Scores from 40-100 are blocked. Any critical unsupported or contradicted claim blocks immediately. These scores are engineering heuristics, not scientific guarantees.

## Stack

- Next.js 16, React 19, and strict TypeScript
- Supabase Postgres, Auth, and row-level security
- Gemini 3.5 Flash through `@google/genai`
- Vitest and Playwright
- Vercel

Supabase is the source of truth for catalogue data, conversations, evaluations, reports, and feedback. Gemini is the only runtime language-model provider.

## Local setup

Requirements: Node.js 20+, npm 10+, a Supabase project, and a Gemini API key.

```bash
npm install
cp .env.example .env.local
```

PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Set the following values in `.env.local`:

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
APP_BASE_URL=http://localhost:3000
REPORT_TOKEN_SECRET=
```

`REPORT_TOKEN_SECRET` must be a random value of at least 32 characters. Never prefix the Gemini key, service-role key, or report secret with `NEXT_PUBLIC_`.

Apply migrations in order, seed the catalogue, and start the app:

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase db seed
npm run dev
```

## Main routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Storefront, catalogue, comparison, and chat |
| `/dashboard` | Authenticated owner | Quality overview, full conversations, catalogue management, and assistant settings |
| `/login` | Public | Secure owner sign-in; successful authentication creates an HttpOnly session cookie |
| `/report/[token]` | Valid report token | Conversation report and feedback |
| `/api/chat` | Public, rate-limited | Recommendation pipeline |
| `/api/catalog/products` | Public GET / owner POST | Catalogue access and creation |
| `/api/settings` | Public GET / owner POST | Redacted settings read and owner update |
| `/api/report` | Scoped capability or report token | Report creation and feedback |
| `/api/health` | Public | Secret-safe readiness flags |

The operations dashboard and its conversation API require a server-verified Supabase session with `app_metadata.role` set to `owner`. Sessions use `HttpOnly`, `Secure` (in production), `SameSite=Lax` cookies; unauthenticated visitors are redirected to `/login`, and non-owner accounts are denied. Catalogue, inventory, image, visual-analysis, and assistant-setting mutations enforce the same role server-side. Conversation lists and all-dataset KPIs load without transcripts; one transcript is fetched only when selected.

## Cost estimate for 1,000 conversations per day

The planning case assumes four recommendation turns per conversation, one Gemini request per recommendation turn, about 2,200 input tokens, and 600 output/thinking tokens per turn.

```text
4,000 model requests/day
8.8M input tokens/day  * $1.50/M = $13.20/day
2.4M output tokens/day * $9.00/M = $21.60/day
Model total                       = $34.80/day
30-day model total                = $1,044/month
With a 20% traffic/retry reserve  = about $1,253/month
```

Adding a $20 Vercel Pro baseline and $25 Supabase Pro baseline gives an initial planning total of about **$1,298/month**, before taxes and usage overages. Pricing should be checked again before launch: [Gemini API](https://ai.google.dev/gemini-api/docs/pricing), [Vercel](https://vercel.com/pricing), and [Supabase](https://supabase.com/pricing).

Actual recommendation-generation usage should be lower when a turn is a clarification, store-policy question, off-topic request, no-match response, or catalogue-built fallback. The semantic slot interpreter runs only when use, collection, or no-fixed-budget meaning is due, or an explicit correction may change one of those fields; deterministic size and numeric-budget turns do not rely on its output. At the documented planning rates, a conservative per-call allowance of about 1,200 input tokens and the configured 768 output/thinking-token ceiling is about $8.71 per 1,000 interpreted turns. Two interpreted turns per conversation at 1,000 conversations/day would be about $522.72 per 30-day month before reserve, or $627.26 with the 20% reserve. Actual usage should be measured because resolved fields, deterministic fast paths, provider caching, thinking-token usage, and pricing affect the total.

## Known limits

- No medical, injury-prevention, biomechanical, or guaranteed-fit advice
- No verified fit without an in-person try-on and sizing history
- No unverified discounts, delivery dates, opening hours, return approvals, or stock reservations
- No payment capture or autonomous inventory holds
- Lebanese Arabic/Arabizi understanding is intentionally not claimed to be perfect; unfamiliar, contradictory, or low-confidence language can still require clarification
- Deterministic fast paths and evidence-bound semantic slots both need continued evaluation against a larger native-speaker, human-labelled corpus
- Operational security still depends on key rotation, backups, monitoring, and owner-account MFA

## Next steps

1. Build a native-speaker Arabizi regression set.
2. Add inventory/POS integration and audited reservations.
3. Add owner MFA, report revocation, retention, export, and deletion controls.
4. Add provider, latency, and blocked-claim monitoring.
5. Automate image-provenance checks.

## Verification

```bash
git diff --check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit --omit=dev
```

The latest checked results and deployment smoke tests are recorded in [`docs/PRODUCTION_READINESS.md`](docs/PRODUCTION_READINESS.md).

## Development disclosure

Google Gemini, OpenCode, and Codex assisted with exploration and implementation. The final code, tests, security boundaries, and release checks were reviewed against the assessment requirements before submission.
