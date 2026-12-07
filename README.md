# Coach Derrick — Training & Booking Site

Next.js (App Router) + TypeScript + Tailwind CSS. Data and sign-in run on
**Supabase**, shared across every device. Payments (Stripe) are **not
connected yet**: checkout is pretend and nothing is charged.

## Run it

```bash
npm install        # first time only
npm run dev        # http://localhost:3000
npm test           # unit tests (availability, time zones, validation)
npm run build      # production build check
```

Needs `.env.local` with the Supabase values (see Environment variables).

## Where things live

| Path | What |
| --- | --- |
| `app/` | Pages: `/`, `/book`, `/book/confirmation`, `/account`, `/admin`, `/admin/sign-in` |
| `components/` | UI building blocks (layout, home sections, buttons, cards) |
| `lib/types.ts` | Data types (match `supabase/schema.sql`) |
| `lib/data/` | **The only data access layer.** Reads and writes Supabase |
| `lib/supabase.ts` | The Supabase connection (publishable key only) |
| `lib/auth.ts` | Who is signed in; admin email + password sign-in |
| `lib/account-session.ts` | Customer sign-in by emailed link (magic link) |
| `lib/availability.ts` | Open-slot rules: openings − blocks − bookings − notice |
| `lib/time.ts` | America/Boise time zone helpers |
| `public/programs/` | THE CODE (Virtual Programs). Static files, **do not edit** |
| `supabase/schema.sql` | Database tables, starting data, security rules, booking functions |

## Virtual Programs (THE CODE)

Served unchanged from `public/programs/`. `/programs` redirects to
`/programs/index.html`. The nav link uses `NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL`
(default `/programs/index.html`); set it in `.env.local` or on Vercel to point
at another domain.

## How it works

- **Book:** `/book`. Payment is pretend: nothing is charged. Use an email
  starting with `decline@` (e.g. `decline@test.com`) to see a declined payment.
  Bookings are real rows in Supabase.
- **Account:** `/account`. Customers get an emailed sign-in link and see only
  their own sessions; they can book remaining sessions and cancel.
- **Admin:** footer → "Enter as admin" → `/admin/sign-in`. Only Derrick's
  account (`apttmh.db@gmail.com`, email + password) gets in. He changes
  openings, time off, gyms and booking rules; `/book` follows right away and
  the home page within a few minutes.

## Supabase

### Security

The website uses only the **publishable** key. Everything is protected by
Row Level Security in `supabase/schema.sql`:

- Anyone: read packages, gyms, openings, settings; see busy times (no names);
  book through `complete_checkout()`.
- A signed-in customer: read their own customer, athletes, purchases,
  credits and bookings; book and cancel through `book_with_credit()` and
  `cancel_booking()`.
- Derrick: everything. The admin is defined in one place, `public.is_admin()`
  in `schema.sql`. To change the admin email, change it there **and** in
  `ADMIN_EMAIL` in `lib/auth.ts`, then run `schema.sql` again.

Never put the Supabase **secret** key in browser code or in a
`NEXT_PUBLIC_` variable.

### Setup (already done for this project)

1. SQL Editor → New query → paste `supabase/schema.sql` → Run. Safe to run
   again: it keeps existing data.
2. Authentication → Users → Add user → Create new user: Derrick's email, a
   password, **Auto Confirm User** checked.
3. Authentication → URL Configuration: Site URL = the live address; Redirect
   URLs include `http://localhost:3000/account` and `https://<live address>/account`.
4. **Before real customers use `/account`:** Authentication → Emails → SMTP
   Settings → set up a custom email sender (e.g. Resend). Supabase's built-in
   sender only emails your own team, a few times an hour.

### Environment variables

Put these in `.env.local` (and in Vercel → Project → Settings → Environment
Variables). **Never commit real keys.**

| Variable | Where to get it | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API (Project URL) | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys (`sb_publishable_…`) | No (safe in the browser) |
| `NEXT_PUBLIC_SITE_URL` | Your live address, e.g. `https://coachderrick.com` | No |
| `NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL` | Optional; defaults to `/programs/index.html` | No |

Stripe will add `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` and
`STRIPE_WEBHOOK_SECRET` later (see below).

### 3. Stripe (payments)

`lib/payments.ts` has the step-by-step notes. In short:

1. `npm install stripe`.
2. Add `app/api/checkout/route.ts`. It creates a Stripe Checkout Session
   using the package price **from the database**, never a price sent by the
   browser. Store the booking details (package, gym, time, athletes) in the
   session's metadata. Set `success_url` to
   `/book/confirmation?session_id={CHECKOUT_SESSION_ID}` and `cancel_url` to
   `/book`.
3. Change `createCheckoutSession()` in `lib/payments.ts` to call that route
   and send the browser to Stripe. It already understands a
   `{ status: "redirect", url }` result (`components/booking/ReviewStep.tsx`).
4. Add a webhook route (`app/api/stripe/webhook/route.ts`) for
   `checkout.session.completed`. Verify the signature with
   `STRIPE_WEBHOOK_SECRET`, then record the purchase and first booking by
   calling `complete_checkout()` on the server with the Supabase **secret**
   key (server-only env var, never `NEXT_PUBLIC_`). Then stop letting
   visitors call `complete_checkout()` directly (revoke it from `anon` and
   `authenticated` in `schema.sql`), so a booking only happens after payment.
   Save the Stripe session id in `purchases.stripe_checkout_session_id`; it is
   unique, so a webhook retried twice can't create two purchases.
5. Update `components/booking/Confirmation.tsx` to look the booking up by
   `session_id`.
6. Decide what happens if someone else books the same time while a parent is
   on Stripe's page. Simplest: hold the slot for about 15 minutes when
   checkout starts, or refund automatically if the webhook finds the time
   taken.
7. "+ applicable fees" is shown next to prices. Set up any fees or taxes in
   Stripe so the checkout page shows the real total.
8. Test with Stripe's test cards (e.g. `4242 4242 4242 4242`, and
   `4000 0000 0000 0002` for a decline). Use the Stripe CLI to send webhooks
   to localhost. Then remove the `decline@` test hook in `lib/payments.ts` and
   the "no real payment" note in `ReviewStep.tsx`.

## Deploying (Vercel)

1. Push the project to GitHub, then import it at vercel.com (it detects
   Next.js automatically).
2. Add the environment variables from the table above, for Production,
   Preview and Development, then redeploy.
3. After you connect a domain, set `NEXT_PUBLIC_SITE_URL` to it so link
   previews, the sitemap and search engines use the right address.

## Before launch: items for Derrick

Most are marked with a `TODO` comment in the code:

- Approve the Light, Standard and Elite descriptions (Supabase → Table Editor → `packages`).
- Elite Package session length: the source says both 60 and 75 minutes.
- Photos (hero, about, link preview) and a logo, if he has one.
- Email, phone and Instagram (footer, "no times available" messages).
- The "next steps" instructions on the confirmation page.
- His real weekly schedule (set in `/admin`).

## Credits

The link-preview image uses Barlow Condensed (`assets/fonts/`), under the SIL
Open Font License (`assets/fonts/OFL.txt`).
