# Root Logic Commerce

Configurable online shops for small businesses in Bangladesh — by Root Logic Lab.
One codebase serves many stores (one per domain). Each owner manages their shop in a mobile-first
admin panel in English or বাংলা. Customers pay cash on delivery.

- **Storefront:** 5 themes with layout presets and a home-page builder; categories, brands,
  filters and search that forgives typos; product pages with variants, size charts, reviews,
  reels, related and "bought together" products; cart and guest checkout (district picker with
  automatic delivery zone, coupons, gift cards, reward points, optional SMS code); online payment
  (bKash, Nagad, SSLCommerz — in full or an advance with the rest as cash on delivery); order
  tracking; landing pages; combos and flash sales; blog; popups, social proof, newsletter;
  back-in-stock alerts and pre-orders; an installable app (PWA); SEO (sitemap, JSON-LD, feeds);
  Meta/TikTok pixels with server events, GTM, GA4 and Clarity; English and বাংলা.
- **AI (optional, with limits per shop):** a shop assistant that answers and takes orders in chat,
  "just talk" voice checkout, try-on pictures, writing help, and "Do it with AI" for the owner —
  every change is shown for a yes before it happens.
- **Admin (mobile-first, Simple/Pro, light or dark):** orders with a full status flow, bulk actions,
  invoices and packing slips, returns and exchanges, manual and counter (POS) sales; couriers
  (Steadfast, Pathao, RedX) with tracking sync, payouts and parcel scanning; fraud guard and
  courier score; customers, follow-ups and auto-assignment to staff; stock, purchases and
  suppliers; expenses, profit calculator, reports and a daily summary; campaigns, re-order and
  review reminders, affiliates; auto-calling to confirm orders; office (attendance, requests,
  payroll); backups; design editor, pages, texts; activity log with undo; video guides.
- **Plans:** Root Logic Lab grants premium modules per shop; the owner switches them on in Features.
  `UNLOCK_ALL_FEATURES=ON` unlocks and shows every premium module on that deploy (for demos); `OFF` is the default.
- **Quality:** TDD, 100% merged coverage (unit + integration + browser + server), zero console
  errors and zero axe violations in e2e, Lighthouse ≥ 95 on mobile. `pnpm verify` is the gate.

Spec: [`docs/BUILD_SPEC.md`](docs/BUILD_SPEC.md) · progress and decisions: [`PROGRESS.md`](PROGRESS.md) ·
design: [`design/README.md`](design/README.md).

## Set up in 10 steps (local)

1. Install **Node 22** and **pnpm** (`corepack enable`).
2. `git clone <this repo> && cd Root-Logic-Commerce`
3. `pnpm install`
4. `cp .env.example .env.local` — the comments explain every value.
5. For a quick start without Postgres, set `DATABASE_URL=pglite:.data/db` (Postgres in-process,
   migrated automatically). For real Postgres, use `postgres://…` and run `pnpm db:migrate`.
6. Set `AUTH_SECRET` and `SETTINGS_KEY` to two random strings of 32+ characters
   (`openssl rand -hex 32`).
7. Set `BOOTSTRAP_OWNER_EMAIL` / `BOOTSTRAP_OWNER_PASSWORD` (your shop owner login) and, optionally,
   `BOOTSTRAP_SUPER_EMAIL` / `BOOTSTRAP_SUPER_PASSWORD` (Root Logic Lab's plan manager).
8. Edit `store.config.ts`: store name, slug, default theme and language.
9. `pnpm dev`, then open http://localhost:3000 (shop) and http://localhost:3000/admin (admin).
10. Before every push, run `pnpm verify`: lint, types, tests, build, Lighthouse, e2e and the 100%
    coverage gate. CI runs exactly the same, plus separate lint, unit, integration and e2e jobs
    so a failure shows which layer broke.

## Deploy

**VPS (Namecheap Spark or any 1 vCPU / 2 GB Ubuntu 24.04)**: everything is in [`deploy/`](deploy/):

```bash
REPO=https://github.com/<you>/Root-Logic-Commerce.git ACME_EMAIL=you@example.com bash deploy/setup.sh
```

The script installs Postgres (tuned small), Node 22, PM2 and Caddy. It then writes `/etc/rlc/env`,
builds, migrates and starts the app. Caddy issues TLS automatically for every store domain listed in
`BOOTSTRAP_HOSTS`. Media is stored on local disk (`/var/lib/rlc/media`). Sending messages, purging
old analytics rows and nightly `pg_dump` backups (the last 7 are kept) run by themselves. Re-run the
script to update.
Measured footprint: 132 MB idle, 192 MB under load, 104 req/s on one CPU (see `PROGRESS.md`).

**Vercel**: import the repo, then set:

- `DATABASE_URL` (Neon or Supabase Postgres)
- `AUTH_SECRET`, `SETTINGS_KEY`, `CRON_SECRET`
- `HOSTING_PROFILE=vercel`
- `STORAGE_DRIVER=s3` with the `S3_*` values (Cloudflare R2 or AWS S3)

`vercel.json` runs the migrations during the build and keeps functions in Singapore (`sin1`, next to
a Neon `ap-southeast-1` database). Vercel Cron calls `/api/cron/outbox` once a day, the most the Hobby
plan allows; on Pro, change the schedule to `*/10 * * * *` so messages go out every 10 minutes.
Neon Object Storage works as the S3 store (`S3_ENDPOINT` = the branch storage endpoint,
`S3_REGION=ap-southeast-1`). The full list of variables is in `deploy/vercel.env.example`.

### Demo shop

`SEED_DEMO=attar-aloy` makes the build fill an empty shop (`pnpm db:seed`, `scripts/seed-demo.ts`):
the Attar Aloy theme, 14 attars, body sprays and gift boxes with photos, a month of orders in every
status, approved reviews, policy pages and the coupon `ALOY10`. Every build with `SEED_DEMO` also
grants every premium module and switches it on, with content for each: reels, a combo, a flash sale,
blog posts, a popup, a landing page (`/offer/oud-al-layl`), gift cards and reward points. Each part is
added once. Photos and videos are free stock from [Pexels](https://www.pexels.com/license/).

## Services and keys

Everything outside the shop is optional and set in `.env` (secrets) or the admin (per-shop keys,
sealed with `SETTINGS_KEY`). Each has a `*_TRANSPORT=log` mode that writes what would be sent to
`NOTIFY_LOG_FILE`, so development and the e2e suite never call a provider or move money.

| Service | Where its keys go | Test mode |
|---|---|---|
| SMS / email / WhatsApp messages | Admin → Messages | `MESSAGES_TRANSPORT=log` |
| Couriers (Steadfast, Pathao, RedX) | Admin → Couriers | `COURIER_TRANSPORT=log` |
| Online payment (bKash, Nagad, SSLCommerz) | Admin → Online payment (sandbox switch) | `PAYMENT_TRANSPORT=log` |
| Auto-calling (any IVR provider with a call link + token) | Admin → Auto-calling | `CALL_TRANSPORT=log` |
| Meta / TikTok server events | Admin → Tracking | `TRACKING_TRANSPORT=log` |
| AI chat, voice, writing, owner assistant (Claude) | `ANTHROPIC_API_KEY` | `AI_TRANSPORT=log` |
| AI try-on pictures (Gemini) | `GEMINI_API_KEY` | `AI_TRANSPORT=log` |
| Backups (`pg_dump`) | `BACKUP_DIR` | `BACKUP_TRANSPORT=log` |

The payment gateways, couriers and IVR adapters follow each provider's published API and are tested
against recorded replies only: run one sandbox transaction per provider before relying on it.

## Useful commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm verify` | The full quality gate (same as CI) |
| `pnpm test` · `pnpm vitest related <file>` | Fast unit/integration loop |
| `pnpm test:unit` · `pnpm test:integration` | One layer only (`src/**` or `tests/integration/**`) |
| `pnpm test:e2e` | Coverage build, start the server, run Playwright, stop the server |
| `pnpm e2e` | Playwright against an already running server (see `scripts/e2e-serve.sh`) |
| `pnpm db:migrate` | Apply migrations to `DATABASE_URL` |
| `pnpm themes:gen` | Re-register theme folders after adding one under `src/themes/` |
| `pnpm lighthouse` | Lighthouse gate on the production build |

## Run the build unattended (Claude Code)

Requirements: `claude` (logged in), `git` with push access, `gh` logged in, Node 22 + pnpm.

```bash
git switch <work-branch> && git pull   # the PR branch; main is never pushed to directly
tmux new -s build './scripts/autopilot.sh'   # detach: Ctrl-b d · logs: .autopilot/autopilot.log
```

First run interactively once (`claude`, then "Run the §11 preflight") so it asks for any missing
git or GitHub access in one go. It stops by itself when `PROGRESS.md` starts with
`ALL_PHASES_DONE`, or with `BLOCKED: …` if it needs you. It runs with
`--dangerously-skip-permissions`, so use a dedicated machine or container.
