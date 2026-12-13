# 🎄🚀 Manastu Space — Secret Santa Mission

A premium, space-themed Secret Santa web app for Manastu Space. Each employee gets a personal, secure link by email, opens a floating 3D gift box among the stars and discovers who they're Secret Santa for. The organiser gets a protected dashboard with the complete mapping, live reveal tracking and Excel/CSV/PDF exports.

**Stack:** Next.js 16 (App Router, TypeScript) · Supabase PostgreSQL · Vercel · Resend · React Three Fiber / Three.js · Framer Motion · Tailwind CSS 4.

---

## Contents

1. [How it works](#how-it-works)
2. [Free-tier limits (checked December 2026)](#free-tier-limits-checked-december-2026)
3. [Run it locally](#run-it-locally)
4. [Deploy (Supabase + Vercel + Resend)](#deploy-supabase--vercel--resend)
5. [Organiser guide (admin dashboard)](#organiser-guide-admin-dashboard)
6. [Replacing sample participants with real ones](#replacing-sample-participants-with-real-ones)
7. [Exporting the final mapping](#exporting-the-final-mapping)
8. [Testing](#testing)
9. [Security design](#security-design)
10. [Project structure](#project-structure)

---

## How it works

```
Organiser                                     Participant
─────────                                     ───────────
1. Create event, add/upload participants
2. Generate assignments  ── one server-side draw for the whole pool
3. Preview → Finalise & lock  ── permanent, enforced by DB triggers
4. Send invitations ── each email has a unique 256-bit link  ──►  opens /mission/<token>
                                                                  Welcome → Briefing → Gift box
                                                                  "Hold to ignite" → reveal
5. Watch reveals live, export Excel/CSV/PDF   ◄── revealed_at saved   Revisit → same name, "Well, well…"
```

* **The draw** (`src/lib/derangement.ts`) securely shuffles everyone with `crypto.randomInt` and links each person to the next, forming one gift loop. Nobody gets themselves, everyone gives and receives exactly once, and with 3+ people there are no closed A↔B pairs.
* The whole set is generated **once, at draw time, in one transaction**. Opening a link never generates anything: it only marks the existing assignment as revealed with a single atomic `UPDATE … WHERE revealed_at IS NULL`.
* The recipient's name is **never sent to the browser before the reveal**, and never appears in a URL.

## Free-tier limits (checked December 2026)

| Service | Free tier | What it means for this app |
|---|---|---|
| **Vercel Hobby** | 1M function invocations/month, 100 GB transfer, 300 s max function duration, 1 cron job/day | Plenty for a company Secret Santa. ⚠️ Vercel's fair-use policy says Hobby is for **personal, non-commercial** use. An internal office party app is a grey area; if you want to be strictly compliant use the Pro trial or deploy to another host (the app is a standard Next.js server). |
| **Supabase Free** | 2 projects, 500 MB database | Tiny usage here. ⚠️ Free projects **pause after ~7 days of low activity**. This app ships a daily Vercel cron (`/api/cron/keepalive`) that runs `select 1` to keep it awake. A paused project can be resumed from the Supabase dashboard; no data is lost. |
| **Gmail SMTP** | ~500 emails/day per Gmail account | No domain needed; just an App Password. Recommended for this app. |
| **Brevo Free** | 300 emails/day | No domain needed; verify one sender email address. |
| **Resend Free** | **100 emails/day, 3,000/month**, 1 verified domain (3 per account), 10 requests/second | Enough for ~90 invitations per day (the app refuses bigger batches). ⚠️ Without a verified domain you can only send **from `onboarding@resend.dev` to your own Resend account email**. To email real colleagues you must verify a domain you control (e.g. a subdomain like `santa.manastuspace.com`) by adding DNS records. |

Sources: [Resend quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [Supabase pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines).

## Run it locally

Requirements: Node.js 20.12+ and a PostgreSQL database (a free Supabase project works, or local Postgres 14+).

```bash
npm install
cp .env.example .env.local        # then edit DATABASE_URL, ADMIN_PASSWORD, ADMIN_SESSION_SECRET
npm run db:migrate                # creates tables, constraints, triggers and RLS
npm run db:seed                   # optional: sample event with the 6 fictional participants
npm run dev                       # http://localhost:3000  (admin at /admin)
```

Keep `EMAIL_MODE=dry-run` locally: invitation "sends" just generate links that appear in the dashboard so you can click through the whole experience.

## Deploy (Supabase + Vercel + Resend)

### 1. Supabase (database)
1. Create a free project at [supabase.com](https://supabase.com) (choose a region near your team, e.g. Mumbai `ap-south-1`). Save the database password.
2. **Project → Connect → Transaction pooler**: copy the connection string (port **6543**) and put your password in it. This is `DATABASE_URL`. ⚠️ Don't use the "Direct connection" string (`db.<ref>.supabase.co:5432`): it is IPv6-only and Vercel can't reach it.
3. Create the schema. **On Vercel this happens automatically**: the `vercel-build` script runs `scripts/migrate.ts` (idempotent) before every build. To do it by hand, either:
   * from your computer: put `DATABASE_URL` in `.env.local` and run `npm run db:migrate`, **or**
   * in **SQL Editor**: paste the contents of `supabase/migrations/0001_init.sql` and run it.
4. (Optional) `npm run db:seed` to add the sample event.

RLS is enabled on every table with no policies, and table privileges are revoked from Supabase's `anon` / `authenticated` roles, so the public Supabase REST API exposes nothing. Only the Next.js server (using the database connection string) can read data.

### 2. Email

**Option A: Gmail SMTP (free, no domain needed, recommended for a one-off office event).** About 500 emails/day from a normal Gmail account.
1. Turn on 2-Step Verification for the Google account, then create an **App password** at https://myaccount.google.com/apppasswords.
2. Set `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=<gmail address>`, `SMTP_PASS=<app password>`, `EMAIL_FROM=Manastu Space Mission Control <same gmail address>`.

**Option B: Brevo SMTP (free, 300 emails/day).** Sign up, verify your sender email under *Senders*, then use `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, and the SMTP login + SMTP key from *SMTP & API → SMTP*.

**Option C: Resend** (needs a verified domain to email other people):
1. Sign up at [resend.com](https://resend.com) → **API Keys** → create a key with *Sending access* → `RESEND_API_KEY`.
2. For testing: `EMAIL_MODE=test`, `EMAIL_FROM=Manastu Space Mission Control <onboarding@resend.dev>`, `EMAIL_TEST_RECIPIENT=<the email you signed up to Resend with>`.
3. For real invitations: **Domains → Add domain**, add the DNS records it shows (SPF/DKIM) at your DNS provider, wait for "Verified", then set `EMAIL_FROM=Manastu Space Mission Control <santa@your-verified-domain>`.

### 3. Vercel (hosting)
1. Push this repository to GitHub and **Import** it in [vercel.com/new](https://vercel.com/new) (framework: Next.js, defaults are fine).
2. Add the environment variables from `.env.example` (`DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `APP_URL`, `EMAIL_MODE`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_TEST_RECIPIENT`, `CRON_SECRET`).
3. Deploy. Set `APP_URL` to the final URL (e.g. `https://manastu-santa.vercel.app`) and redeploy so email links are correct.
4. The daily keep-alive cron in `vercel.json` is registered automatically.

### What the organiser needs to provide
| Needed | Used for |
|---|---|
| A GitHub repository (or permission to create one) | Hosting the code for Vercel |
| Supabase **Transaction pooler connection string** | `DATABASE_URL` |
| A chosen **admin password** (12+ chars) | `/admin` login |
| Resend **API key** + the **email you signed up with** | Test sends |
| A **domain you control** verified in Resend + sender address | Real invitations to colleagues |
| Vercel account (import the repo, paste env vars) | Deployment |

## Organiser guide (admin dashboard)

Go to **`/admin`** and log in with `ADMIN_PASSWORD`. Sessions last 8 hours; 5 wrong passwords lock an IP out for 15 minutes.

1. **Create event**: name, gift-exchange date (enables countdowns), optional budget.
2. **Participants tab**: add people one by one, or **Upload CSV** (`Full Name,Email Address`, see `public/participants-template.csv`). The upload is validated first and shows a preview; choose *Replace current list* or *Add to list*. Edit or remove anyone while the event is a draft.
3. **Assignment record tab → Generate assignments.** You can preview the mapping (recipients are blurred until you click *Show recipients*), **Regenerate** (explicit, with confirmation) or **Discard draw** to edit participants again.
4. **Finalise & lock** (type `LOCK`). From now on assignments can never change. The database itself rejects any change.
5. **Invitations tab**: *Preview email*, then **Send invitations**.
   * `dry-run`: no email; personal links are listed on screen.
   * `test`: every invitation goes to `EMAIL_TEST_RECIPIENT`, subject prefixed with `[TEST → Name]`.
   * `live`: real inboxes; you must type `SEND LIVE INVITATIONS` to confirm.
   * *Resend* or *Copy new link* issue a **new** link and invalidate the old one (the assignment stays the same).
   * Delivery status (Not sent / Dry run / Test sent / Sent / Failed + error), sent time, first-opened time and view count are tracked per person. Failed sends can be retried; "Send invitations" only targets people not yet sent.
6. **Track reveals** live: the dashboard refreshes every 15 seconds.
7. **Settings tab**: edit event name/date/budget, optional link-expiry time, and the custom **welcome / reveal / revisit messages** shown to participants (blank = default copy).

> 💡 **Recommended testing flow:** use the *Sample* event (or a new test event) with `EMAIL_MODE=test`, reveal a few missions yourself, then create a **fresh event** for the real draw. Reveals done while testing are recorded on that event, so don't test on the real one.

## Replacing sample participants with real ones

No code changes are needed:
1. Create a new event (e.g. "Manastu Space Secret Santa 2026").
2. Participants tab → Upload your CSV (`Full Name,Email Address`) → *Replace current list* → Import.
3. Generate → check → Lock → switch `EMAIL_MODE=live` (with a verified Resend domain) → Send invitations.

You can delete the sample event in its Settings tab.

## Exporting the final mapping

Assignment record tab → **⬇ Excel** (`.xlsx`), **⬇ CSV**, or **🖨 Print / PDF** (opens a printable page; use your browser's *Save as PDF*). Columns:

`Secret Santa Name | Secret Santa Email | Recipient Name | Recipient Email | Assignment Date | Reveal Status`

Data is read live from the database at download time. Exports are admin-only and never cached.

## Testing

```bash
# Unit + integration tests (needs a throwaway Postgres DB, which is WIPED):
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/santa_test npm test

# End-to-end HTTP tests against a running build (EMAIL_MODE=dry-run on the server):
npm run build && npm start &
E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=<your ADMIN_PASSWORD> npm run test:e2e
```

What's covered (mapped to the requirements):

| # | Requirement | Test |
|---|---|---|
| 1 | Six participants get unique tokens; only hashes stored | `integration` "1." |
| 2–3 | No self-assignment; every recipient exactly once (10,000 randomised runs + DB constraints) | `derangement`, `integration` "2–4." |
| 4 | Assignments persisted | `integration` "2–4." |
| 5 | A participant only sees their own assignment; hidden before reveal | `integration` "5.", `e2e` "mission page never contains…" |
| 6–7 | Refresh / another device shows the same assignment, no regeneration | `integration` "6–7.", `e2e` "reveal returns only…" |
| 8 | Concurrent draws and concurrent reveals are safe | `integration` "8a.", "8b.", `e2e` parallel reveal |
| 9 | Invalid / rotated / expired tokens reveal nothing | `integration` "9.", `e2e` "invalid tokens…" |
| 10 | Admin sees the complete table; admin APIs require a session; CSRF blocked | `integration` "10–11.", `e2e` "admin API is locked down" |
| 11 | Excel/CSV exports match the database | `integration` "10–11.", `e2e` "exports…" |
| 12 | Email invitations: dry-run, test redirect, live confirmation, failure tracking | `integration` "12." |
| 13–14 | Desktop + mobile + low-end fallback | Manual/browser check (see below) |

**Manual device checks:** open a mission link on desktop and phone. Devices without WebGL, with *reduced motion* turned on, with ≤2 CPU cores / ≤2 GB RAM / data-saver, or that drop frames automatically get the lightweight 2D mode. Anyone can switch with the ⚡/✨ button.

## Security design

* **Server-side draw**, generated in one transaction with the event row locked `FOR UPDATE` (concurrent draws are serialised).
* **Database-enforced integrity:** unique giver, unique receiver, `giver <> receiver`, composite foreign keys keeping both people in the same event, and triggers that make locked assignments immutable, block unlocking, and freeze participants after the draw.
* **Tokens:** 32 random bytes (`crypto.randomBytes`), base64url in the link; only the **SHA-256 hash** is stored. Resending rotates the token.
* **Atomic reveal:** one conditional `UPDATE`, so double-clicks, refreshes and multiple devices can't create anything new; all get the same name.
* **No assignment data in URLs, localStorage or public APIs.** The only public endpoint (`POST /api/mission/reveal`) returns just the caller's own recipient name.
* **Admin:** password (constant-time compare) → signed HS256 HttpOnly, `SameSite=Strict`, `Secure` cookie; every admin route verifies it (plus a proxy pre-check), checks `Origin` on writes, validates input with Zod, and login is rate-limited.
* **Privacy headers:** mission/admin/API responses are `no-store`, `noindex`, `Referrer-Policy: no-referrer` (so links never leak via Referer).
* **Supabase RLS** enabled with no policies + privileges revoked from `anon`/`authenticated`.
* CSV export neutralises spreadsheet formula injection; HTML email escapes all user data.

## Project structure

```
src/app/                    Pages & API routes (App Router)
  page.tsx                  Public landing page (SEO, OG image)
  mission/[token]/          Participant experience (server-validated)
  admin/                    Organiser login, events, dashboard, printable record
  api/admin/**              Admin APIs (session-protected)
  api/mission/reveal        Public reveal endpoint (token-authenticated)
  api/cron/keepalive        Daily Supabase keep-alive
src/components/mission/     3D scene (R3F), CSS fallback, flow, WebAudio music/SFX
src/components/admin/       Dashboard UI
src/lib/                    derangement, service (DB logic), email, export, auth, validation
supabase/migrations/        SQL schema, constraints, triggers, RLS
scripts/                    db:migrate, db:seed
tests/                      unit + integration (vitest), e2e (HTTP)
public/participants-template.csv
```

### Brand & assets
Colours follow the Manastu brand system (Deep Orbit Blue `#03083C`, Plasma Blue `#38B6FF`, Deep Space Gradient `#080E2B → #183256`) plus Christmas red `#D7263D`, gold `#F2C14E` and silver. Headings use Aptos (falls back to Segoe UI/Arial), body Arial. The music is a synthesised bell arrangement of the traditional public-domain carol *We Wish You a Merry Christmas*, generated in the browser (no audio files), and **never autoplays**.

The header uses a built-in "Manastu Space" wordmark. To use the official logo: save it as `public/brand/manastu-logo.png` (or `.svg`), set `NEXT_PUBLIC_LOGO_URL=/brand/manastu-logo.png`, and replace `public/brand/email-header.png` (880×192 recommended) for the email header.
