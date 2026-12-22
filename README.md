# M-Ploy: Employability Platform

[![Live Site](https://img.shields.io/badge/Live-www.go--mploy.com-blue?style=for-the-badge)](https://www.go-mploy.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white&style=for-the-badge)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB&style=for-the-badge)](https://reactjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white&style=for-the-badge)](https://supabase.com/)

**An employability platform founded by Cavin Apodo, Founder & CEO of M-Ploy, connecting Kenyan job seekers with employers while building essential skills.**

---

## What is M-Ploy?

M-Ploy helps job seekers find reviewed job listings, build ATS-friendly CVs, track applications and learn employability skills. Employers post roles and manage applicants in one pipeline. The platform also includes **M-Ploy Kids** (parent-supervised learning for children) and a **marketplace** where approved sellers list products.

### Who benefits?

| Job Seekers | Employers |
|---|---|
| Browse job listings reviewed before publishing (verified listings carry a badge) | Post job openings |
| Build ATS-friendly CVs with score reports | Manage applicants from pending to hired |
| Learn with the Ready-to-Work Academy | Reach Kenyan talent |
| Track every application | Verified badge for listings that pass our checks |

### Key features

- **Reviewed job listings** — listings are checked before publishing; those that pass verification show a Verified badge. Always check the badge and never pay anyone to apply.
- **ATS CV builder** — 6 templates with keyword/match scoring. CV export costs **KES 10 per CV on every plan, including Premium**.
- **Ready-to-Work Academy** — 8 self-paced courses (CV writing, interviews, communication, etiquette, personal branding, job search, freelancing, digital literacy) with lessons unlocked in catalogue order by plan: first 3 on Free, first 10 on Basic, all 36 on Premium (no monthly reset).
- **Employer dashboard** — post roles and manage the applicant pipeline.
- **Payments via M-Pesa first** — Free, Basic (KES 999/month) and Premium (KES 1,999/month) by M-Pesa STK Push to Till 6466361 (one month at a time); Paystack remains for card/international and auto-recurring. Features marked "coming soon" in pricing are not part of today's price.
- **M-Ploy Kids** — age-tiered learning and quizzes under a parent/guardian account.
- **Marketplace** — shop from approved sellers; sellers register and manage listings from their dashboard.
- **Reviews** — community stories read by our team before publishing.
- **Events** — upcoming summits, workshops, career fairs and webinars at `/events` (detail pages at `/events/:slug`), managed from the Admin Console → Events tab. Past events stay listed for the record.

### Authentication

Email/password and Google sign-in run on **Supabase Auth**. Roles (job seeker, employer, admin) are assigned server-side in the `user_roles` table; employer and admin access additionally require access codes issued by M-Ploy.

---

## Tech stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18 • TypeScript • Vite • Tailwind CSS • shadcn/ui |
| **Backend** | Supabase (PostgreSQL, Auth, Storage, Edge Functions) • Paystack |
| **Quality** | Vitest • Playwright • ESLint • GitHub Actions CI |

---

## Development

This project uses [Bun](https://bun.sh).

```bash
bun install            # install dependencies
bun run dev            # start the dev server
bun run lint           # ESLint
bun run typecheck      # tsc --noEmit
bun run test           # Vitest unit tests
bun run build          # production build
bun run preview        # preview the production build
```

### End-to-end smoke tests (Playwright)

```bash
bunx playwright install chromium   # once
bunx playwright test               # builds + previews locally, then runs e2e/smoke.spec.ts
PLAYWRIGHT_BASE_URL=https://www.go-mploy.com bunx playwright test   # against a deployment
```

CI (`.github/workflows/ci.yml`) runs install, lint, typecheck, unit tests and build on every push to `main` and on pull requests.

### Sitemap (Google visibility)

`public/sitemap.xml` lists every public route so search engines can find
new pages. Whenever a public route is added or removed in `src/App.tsx`,
update the `ROUTES` list in `scripts/generate-sitemap.mjs` and regenerate:

```bash
node scripts/generate-sitemap.mjs            # lastmod = today (Africa/Nairobi)
node scripts/generate-sitemap.mjs 2026-12-21 # or pin a date
```

Commit the regenerated `public/sitemap.xml`. Protected routes are excluded
(and disallowed in `public/robots.txt`). Dynamic detail pages such as
`/events/:slug` are not listed individually — the sitemap lists `/events`,
and detail pages are discoverable via internal links plus their schema.org
Event JSON-LD. (Future: generate event URLs at build time from Supabase.)

---

## Links

- **Live site:** [www.go-mploy.com](https://www.go-mploy.com)
- **Repository:** [github.com/T-code-bit/mploy](https://github.com/T-code-bit/mploy)

**Made in Kenya, for Kenyan talent.**
