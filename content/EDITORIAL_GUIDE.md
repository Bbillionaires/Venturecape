# VentureCape editorial guide

This guide governs every service page, category hub and supporting article. All
content starts as `status: draft`. Nothing is published or indexed until the
founder, an editor and a compliance reviewer have approved it (see the CMS
approval workflow in `/admin/content`).

## Voice — De'Aris Henry's entrepreneurial voice

- Entrepreneur to entrepreneur. Direct, practical, ownership-minded, strategic,
  relationship-driven, conversational, educational, mutually beneficial.
- Use thoughtful questions that reframe the problem. Example of the tone (do not
  copy verbatim on every page): "Having a great business idea doesn't
  necessarily mean you have everything you need to build a great business.
  Sometimes the better question is: who already possesses the resources,
  relationships or infrastructure that could help you accomplish your
  objective?"
- Use realistic **hypothetical** financial scenarios and comparisons. Always
  label them as hypothetical ("Consider a hypothetical…", "Imagine a company
  that…"). Keep arithmetic correct.
- Vary structure between pages. No generic repeated prose, no templated
  paragraphs that differ only by the service name.

## Hard rules (compliance)

1. **Never invent** founder experiences, anecdotes, credentials, client names,
   testimonials, relationships, partnerships, deal counts, results or
   statistics. Do not write "in my years of experience", "we have helped
   hundreds of", "our network includes [named firm]", etc.
2. VentureCape is **not** a registered broker-dealer, investment adviser,
   lender, funding portal, talent agency, employment agency, law firm, CPA
   firm or collection agency. Never imply otherwise. For capital-related
   services say "readiness", "education", "preparation" and "authorized
   introductions where lawful"; never "we raise capital", "we secure funding",
   "we negotiate your investment", "we get you a loan".
3. **No guarantees** of results, funding, rankings, deals, revenue, licensing
   income, introductions or counterparties.
4. Describe VentureCape's actual role: relationship-driven strategic commercial
   development, opportunity sourcing, authorized introductions and placement
   of **client-prepared, client-approved** proposals. The client prepares,
   verifies and approves its proposals; VentureCape does not bind clients or
   receive funds on their behalf.
5. Participation model (may be described, never with promised numbers):
   - Minimum opportunity: USD 250,000.
   - VentureCape participates through a personalized schedule that may include
     equity participation and separate perpetual backend revenue and profit
     participation, determined server-side from objective inputs and subject to
     human, legal and compliance review. Readers can explore an illustration at
     `/calculator`.
   - Regulated services receive no automated illustration; they require review.
6. Do not provide legal, tax, investment or accounting advice. Recommend
   qualified licensed professionals where relevant.
7. External references: only stable, authoritative sources (e.g. sba.gov,
   sec.gov, finra.org, uspto.gov, copyright.gov, wipo.int, sam.gov, ftc.gov,
   trade.gov, oecd.org). Every reference is recorded with `verified: false`
   until an editor checks it.
8. Jacksonville / Florida / national / international content only when it is
   genuinely relevant. No fake offices, no city doorway pages.
9. No keyword stuffing. Use the primary keyword naturally in the H1 or intro,
   one H2 and the meta description.

## File format — `content/services/<slug>.md`

```markdown
---
slug: business-growth-consulting
name: Business Growth Consulting
category: business-growth
title: "Business Growth Consulting Services | VentureCape"   # <= 60 chars
metaDescription: "…"                                          # 120–158 chars
h1: "…"
primaryKeyword: business growth consulting services
secondaryKeywords: ["…", "…"]
longTailKeywords: ["…", "…", "…"]
informationalKeywords: ["…"]
commercialKeywords: ["…"]
searchIntent: commercial-investigation
keywordMetrics: unverified   # never invent volume or difficulty
status: draft
lastReviewed: null
relatedServices: [slug-a, slug-b, slug-c]
faqs:
  - q: "…?"
    a: "…"
externalReferences:
  - title: "…"
    url: "https://…"
    verified: false
---

Body in Markdown. Use `##` for H2 and `###` for H3. Do not repeat the H1.
```

### Body requirements (service pages)

- At least **1,000 original meaningful words** in the Markdown body, excluding
  the FAQ frontmatter. Target 1,500–2,500 where useful.
- Must cover: the problem, strategies, who benefits, common mistakes,
  practical (hypothetical) examples, VentureCape's actual value and role,
  participation & eligibility, and a closing call to action pointing to
  `/find-an-opportunity`, `/network` or `/apply`.
- 3–6 FAQs.
- Internal links in Markdown to related services: `[Strategic Partnerships](/services/strategic-partnerships)`.

## Verification

`npm run content:report` prints per-page body word count and missing metadata.
A page cannot be approved in the CMS unless it passes the report.
