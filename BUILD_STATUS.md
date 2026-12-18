# BUILD_STATUS — VentureCape (theventurecape.com)

_Last updated: 2026-12-16. Status reflects what was actually built and tested in this repository, not phase percentages._

**Overall: feature-complete MVP codebase, tested locally. NOT production-ready.** Production readiness is blocked on owner-supplied assets, credentials, legal review, owner financial decisions and content approval (see [Outstanding dependencies](#outstanding-dependencies)). No contract, formula or content has been approved or published by this build.

**Staging deployment (Vercel):** https://theventurecape.com (also https://venturecape.vercel.app; www redirects to the apex) — project `venturecape`, deployed from branch `claude/amazing-hypatia-olgjmi`, env `CONTENT_PREVIEW=1` (draft pages visible with a draft banner) and `SITE_NOINDEX=1` (robots.txt disallows all, every response `X-Robots-Tag: noindex`, empty sitemap). Verified live: home, about, services, a service page, calculator, apply, admin all return 200 with no browser console errors. No database is connected yet, so forms, admin login and signing show their "not configured" states.

---

## Test results (latest run)

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | ✅ 0 errors, 0 warnings |
| Typecheck | `npm run typecheck` | ✅ clean |
| Production build | `npm run build` | ✅ 83 static pages + dynamic routes |
| Unit tests | `npm test` | ✅ 91 passed (DB suites skipped without a test DB) |
| Unit + DB integration | `npm run test:db` (local PostgreSQL 16) | ✅ **142 passed** (88 unit + 54 integration) |
| End-to-end | `npm run test:e2e` (Chromium, desktop 1366×900 + Pixel 7 mobile) | ✅ **30 passed** |
| Content report | `npm run content:report` | ✅ 54/54 service pages and 5/5 hubs pass automated checks; 0 published |
| Manual live walkthrough | Playwright script against `next dev` + local DB | ✅ see below |

### What the tests cover
- **Compensation engine (55 unit tests):** every tier boundary (50,000 / 50,000.01 / 99,999.99 / 100,000 / 249,999 / 250,000 …), all spec examples (50/50/12.5/37.5; 48.65/48.95/49.1/12.275/36.825; 5/15/5/15), reduced 5% floor only with verified profit ≥ USD 500k **and** owner approval, priority option, negative profit, invalid inputs, exact decimals, config validation.
- **Core units:** TOTP against RFC 6238 vectors, scrypt, AES-256-GCM tamper detection, canonical JSON, ECB FX parsing, log redaction, references, least-privilege permissions (only owner approves/countersigns), ISO country list and search, GeoJSON validation, word counting, markdown sanitisation (script/onerror/javascript: removed), form schemas (strict calculator rejects client policy values), schedule rendering (exact rates, explicit governing law), AI prompt-injection delimiting and "no compensation fields in AI output", country storage tamper handling.
- **Database integration (real PostgreSQL, fresh DB per run):**
  - RLS enabled on **every** public table; `anon` and `authenticated` denied on 15 private tables (read) and inserts; anon sees only published content and reference data.
  - Full engagement lifecycle: minimum USD 250k, non-USD blocked without FX, DB-enforced status transitions, no quote before compliance clearance, provisional-formula quotes cannot be approved, approved formulas immutable, exact stored quote (score 93 → 46.85 / 47.55 / 47.9 / 11.975 / 35.925), compensation results immutable, master terms require legal review then owner approval (approved text immutable), issue requires verified identity + authority, **unverified AI-cited authorities block approval**, signing link stored only as a hash, issued documents frozen, OTP wrong-code attempts counted, missing acknowledgment / changed document hash rejected, replay rejected, signatures immutable, activation impossible before countersignature + corporate approvals (DB trigger), executed PDF snapshot immutable with embedded document hash, audit chain intact and append-only (no update/delete/truncate).
  - Relationships: introductions blocked without prospect permission and without a client-approved, compliance-cleared proposal.
  - CMS: idempotent import of 59 pages, compliance approval blocked while references unverified, publish only after three approvals, new revision resets approvals, revisions immutable, publishing without approvals rejected by DB constraint.
- **E2E (desktop + mobile):** first-visit intro → skip → Escape cannot dismiss without country → keyboard search/Enter → confirm → stored `{code, confirmedAt}` → chip updates → no re-show; arrow-key listbox; reduced motion skips intro but still requires country; missing video → starfield; failed GeoJSON → list fallback still works; WebGL disabled → fallback message; tampered storage discarded; 13 core pages render with one H1 + canonical and no console errors; 404s; apply requires country; calculator server result (46.85% / 11.975%) and regulated-service gating; API rejects client policy fields (422) and cross-origin posts (403); admin/sign `X-Robots-Tag: noindex` + meta robots + redirect to login; sign pages `Referrer-Policy: no-referrer`; sitemap excludes drafts/admin/sign/terms; robots disallows private areas; CSP/nosniff/no `x-powered-by`.
- **Live walkthrough (manual, recorded):** public API application → admin login (bad password rejected) → mandatory MFA enrolment (bad code rejected) → formula draft + owner approval → status/compliance/identity/profit verification → quote → approval → approved_for_terms → AI run correctly refused without key → master terms import/legal review/approval → package draft → approval → signing link → client on mobile: checkboxes locked until End key reaches bottom, wrong OTP rejected, correct OTP signs → countersign → activate → executed PDF downloaded (SHA-256 header matches) → audit chain "Intact — 24 records" → CMS import 59 pages → anonymous admin access redirected, anonymous PDF 401. No browser console errors.

### Bugs found and fixed by testing
- Mobile: page-wide horizontal overflow because custom `.btn-*`/`.card` CSS was unlayered and overrode Tailwind utilities (`hidden`, `absolute`) → moved to `@layer components`.
- Mobile: intro starfield intercepted taps on "Skip animation" → overlay made non-interactive, skip control raised.
- Entrance grid could exceed the viewport (globe canvas) → `minmax(0,…)` columns.
- Admin nav missing after MFA (persisted layout) → separate `(auth)` and `(console)` route groups.
- `admin:bootstrap` failed under the react-server condition → `createAdmin` moved to a Next-free module.

---

## Completed work by area

### Brand, entrance, globe (spec phase 1)
- Original V/cape emblem (SVG), navy/gold/space palette, self-hosted Geist fonts.
- `CinematicEntrance` states loading/intro/globe/website; portal dialog with focus trap, inert background, focus restoration; Escape skips intro but cannot dismiss without a country; reduced motion → globe; video path (muted, playsInline, autoplay, error/refusal/stall/15 s cap) with **starfield fallback because no video is supplied**.
- `GlobeView` (globe.gl, dynamically imported, SSR off): local GeoJSON validated against the bundled ISO list, gold borders, hover/tap labels, selected highlight, fly-to, drag/zoom, auto-rotate unless reduced motion, ResizeObserver, pause when hidden, full disposal; WebGL/data failure falls back to the independent searchable list.
- Accessible country combobox (249 ISO entries incl. territories, aliases, neutral names, Kosovo `XK`); not inferred from IP; stored locally with timestamp; change country / replay intro from header and footer; pre-paint script avoids overlay flash for returning visitors.

### Public site, SEO, forms (phase 2)
- Routes: home, about, founder philosophy, how it works, services directory, 5 category hubs, 54 service pages, find an opportunity, join network, apply (+confirmation), calculator, resources, privacy, contact, terms (draft, noindex), 404.
- Content drafts: 54 service pages (75,241 body words, min 1,266 by strict counter), 5 hubs (942–1,304), 162 article **briefs** (no articles written), editorial guide, draft master terms. All `status: draft`.
- SEO: per-page title/description/canonical/OG, breadcrumbs + BreadcrumbList, Organization JSON-LD; Service/FAQPage JSON-LD only on published pages; sitemap of indexable pages only; robots; drafts `noindex`.
- Forms: application (all spec fields, honeypot, consent), network application, server-side calculator (illustration only, regulated services gated, profit never verified client-side). Cookieless funnel analytics honouring DNT/GPC.

### Database & security
- 7 migrations (below): UUID keys, FKs, constraints, indexes, UTC timestamps, RLS default-deny, DB-enforced status machine, immutable formula/agreement/signature/snapshot/revision/compensation records, hash-chained append-only audit log, introduction and content-approval guards.
- Admin auth: scrypt, lockout, rate limits, mandatory TOTP MFA, DB sessions, SameSite=Strict httpOnly cookie, role-based least privilege checked on every page, server action and admin route.
- Field encryption (AES-256-GCM) for MFA secrets and ID last-4; IP hashing; log redaction; same-origin + JSON content-type checks on public POSTs; CSP, HSTS (prod), frame-ancestors none; noindex header on private routes; no-referrer on signing links.

### Admin console, AI, agreements, CMS (phase 3)
- Dashboard (readiness of formula/email/AI/FX/preview, pipeline counts, funnel), applications list/detail, network, relationships (proposal versions by email reference, client approval, compliance clearance, prospects with contact permission, introductions), formulas, agreements, content, audit (chain verification).
- AI analysis: OpenAI Responses API with Zod structured output (role + alternative, duties, approvals, instruments, covered assets, growth milestones, jurisdiction/governing-law/arbitration options, enforceability, licensing, compliance, risks, supporting documents, cited authorities); applicant data delimited as untrusted; every authority stored **unverified**; human verification needs an https source; unverified authorities block agreement approval; AI has no write path to compensation. **Not exercised against the live API (no key).**
- Agreements: versioned master terms with legal review + owner approval, personalized Schedules A–D (economic, role & jurisdiction, covered assets, payment) from the approved quote, frozen document + SHA-256, approval gates, hashed 14-day signing link.

### Signing & PDF (phase 4, code-complete)
- `/sign/[token]`: full document in a focusable scroll region (keyboard End/PageDown works), unlock at bottom, download exact version, 8 separate acknowledgments with timestamps, typed legal name, email OTP (hashed, 10 min, 5 attempts, rate limited), document-hash check, signing intent, IP hash + UA, canonical record hash; owner countersignature (MFA session), deterministic tamper-evident PDF (pdf-lib, document hash in metadata and footer of every page, execution record) stored immutably; client and admin download; activation after corporate approvals.

---

## Not implemented / partial (honest list)
- **Cinematic video, poster, final logo** — not produced (external tool + owner approval required). Starfield fallback ships.
- **162 supporting articles** — briefs only; `/resources` lists topics, no article pages.
- **Keyword research** — all metrics marked `unverified`; no volume/difficulty invented.
- **External references in content** — all `verified: false`; several section-level URLs and regulatory statements (FDCPA/FTC/CFPB, FAR contingent fees, SAM UEI, record-label example terms) need editorial/compliance verification.
- **Live legal-source retrieval** for AI — no research integration; authorities remain unverified until a person verifies them.
- **Admin UI for appointments, equity/asset interests, economic participations and payments** — tables and constraints exist; no screens yet.
- **Admin user management UI** — accounts created via `admin:bootstrap`/`createAdmin`; no in-app invite/role editor or MFA reset flow.
- **Search Console / analytics vendor** — not connected (no credentials). Internal cookieless events only.
- **Search performance import, keyword records UI** — tables exist; no UI.
- **Backups, retention and deletion jobs** — rely on the database host; retention periods and a deletion procedure need owner/legal decisions.
- **QR code for MFA enrolment** — setup key/URI shown as text.
- Native e-signature validity is subject to jurisdiction-specific legal review.

## Outstanding dependencies
| Item | Owner action |
|---|---|
| Legal review of master terms v0.1 and schedules | Owner reports counsel review complete (2026-12-17); counsel will send any changes. Still to do once the database is live: record the review and owner approval in Admin → Agreements (the system blocks issuing agreements until then) |
| Formula approval (20% standard floor working assumption) and decision on 5% reduced floor | Owner, Admin → Formulas |
| Asset ownership rates, payment waterfall, royalty overlap, accounting definitions, "eligible upfront" definition | Owner + legal/accounting |
| Intro video (MP4/WebM) + poster, final logo (current intro: animated comet-trail cape fallback) | Produce and place in `public/media/` |
| Earth texture licence confirmation | Owner |
| Hosting / domain / database | ✅ Vercel hosts the site; theventurecape.com (Vercel DNS) attached; venturecape.com was taken by a third party. ✅ PostgreSQL provisioned on Railway (project `venturecape`, public TCP proxy). ✅ `APP_SECRET`, `DATA_ENCRYPTION_KEY`, `SETUP_TOKEN` generated and stored in Vercel. ✅ Vercel `DATABASE_URL` set to Railway's public URL; migrations applied by the Vercel build (2026-12-18); live `/admin/setup` reads the database. **Owner action:** create the owner at `/admin/setup`, enrol two-step verification |
| Email: Google Workspace on the secondary domain — code supports SMTP (`SMTP_HOST/PORT/USER/PASSWORD` app password + `EMAIL_FROM`); Resend remains optional fallback. Contact/proposals addresses | Required before issuing any agreement (production refuses without it) |
| FX provider decision (`ecb` available) | Required to accept non-USD submissions |
| OpenAI API key and model choice | Optional; AI analysis disabled without it |
| Content approvals (founder, editorial, compliance), reference verification, keyword research | Before any page is published or indexed |

## Next steps
1. Provision database + hosting, set environment, run migrations, bootstrap owner, enrol MFA.
2. Record the completed legal review and owner approval in Admin → Agreements; owner approves formula and floors.
3. Configure email and FX; run one internal test engagement end-to-end in staging.
4. Editorial/compliance pass on service pages and hubs; verify references; publish progressively.
5. Build remaining admin screens (interests/payments/appointments, user management), write articles from briefs, add analytics/Search Console.

---

## Migrations
1. `20261216000001_core.sql` — extensions, helper triggers, countries, jurisdictions, settings, admin users/roles/sessions, append-only audit events, rate limits
2. `20261216000002_applications.sql` — applications + status machine, identities, FX rates, financial inputs, formula versions, compensation results
3. `20261216000003_network_compliance_ai.sql` — network members, prospects, proposal references, introductions (+guard), appointments, compliance assessments, AI recommendations, legal authorities
4. `20261216000004_agreements.sql` — templates, versions, issues (+guard), signing OTPs, signatures, executed snapshots
5. `20261216000005_interests_cms.sql` — equity/asset interests, economic participations, payments, service categories, content pages/revisions, keywords, links, search performance, analytics events
6. `20261216000006_rls.sql` — RLS on all tables, grants/policies for published content and reference data only
7. `20261216000007_seed.sql` — countries, categories, formula v1 (draft), master-terms template

## Key files
- `app/(public)/**` public pages · `app/admin/(auth|console)/**` admin · `app/sign/[token]` signing · `app/api/**` endpoints (applications, network, calculate, events, sign, admin downloads, cron publish)
- `components/entrance/*`, `components/country/*`, `components/site/*`, `components/forms/*`, `components/admin/ui.tsx`, `components/sign/SignForm.tsx`
- `lib/server/`: `db`, `env`, `crypto`, `auth`, `admin-users`, `permissions`, `audit`, `rate-limit`, `http`, `redact`, `fx`, `reference`, `submissions`, `compensation-core`, `compensation`, `admin-ops`, `ai`, `schedules`, `agreements`, `email`
- `lib/countries`, `lib/geo.ts`, `lib/country-storage.ts`, `lib/content/*`, `lib/validation/*`, `lib/seo.ts`, `lib/site.ts`
- `content/**`, `public/data/*`, `public/textures/earth.jpg`
- `scripts/`: `migrate.ts`, `build-geodata.ts`, `gen-seed.ts`, `content-report.ts`, `admin-bootstrap.ts`
- `tests/unit/*`, `tests/integration/*`, `tests/e2e/*`, `vitest.config.ts`, `playwright.config.ts`
