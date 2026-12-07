# Coach Derrick — Training & Booking Site

Next.js (App Router) + TypeScript + Tailwind CSS. Payments (Stripe) and the
database (Supabase) are **not connected yet**: the site runs on mock data
saved in the browser.

## Run it

```bash
npm install        # first time only
npm run dev        # http://localhost:3000
npm test           # unit tests (availability, time zones, data layer)
npm run build      # production build check
```

## Where things live

| Path | What |
| --- | --- |
| `app/` | Pages: `/`, `/book`, `/book/confirmation`, `/account`, `/admin` |
| `components/` | UI building blocks (layout, home sections, buttons, cards) |
| `data/packages.ts`, `data/locations.ts` | Packages and starting gym list |
| `lib/types.ts` | Data types (match `supabase/schema.sql`) |
| `lib/data/` | **The only data access layer.** Mock (localStorage) for now |
| `lib/availability.ts` | Open-slot rules: openings − blocks − bookings − notice |
| `lib/time.ts` | America/Boise time zone helpers |
| `public/programs/` | THE CODE (Virtual Programs). Static files, **do not edit** |
| `supabase/schema.sql` | Draft database tables (not run) |

## Virtual Programs (THE CODE)

Served unchanged from `public/programs/`. `/programs` redirects to
`/programs/index.html`. The nav link uses `NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL`
(default `/programs/index.html`); set it in `.env.local` or on Vercel to point
at another domain.

## Trying it out (mock mode)

- **Book:** `/book`. Payment is pretend: nothing is charged. Use an email
  starting with `decline@` (e.g. `decline@test.com`) to see a declined payment.
- **Account:** `/account`. Enter the email you booked with to see remaining
  sessions and book or cancel them.
- **Admin:** `/admin`. Click "Enter as Derrick (dev only)". Change openings,
  time off, gyms and booking rules; `/book` updates right away. Settings has
  "Add 3 sample bookings" and "Reset all test data".
- Everything is saved in your browser only (localStorage). Another browser or
  device starts fresh.

## Connecting Supabase and Stripe later

Every place that changes is marked in the code. Search for `TODO: Supabase`
and `TODO: Stripe`. The rest of the site (pages, booking steps, admin screens)
only talks to `lib/data/index.ts` and `lib/payments.ts`, so those two files
are where most of the work happens.

### 1. Environment variables

Copy `.env.example` to `.env.local` (and add the same values in Vercel →
Project → Settings → Environment Variables). **Never commit real keys.**

| Variable | Where to get it | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Your live address, e.g. `https://coachderrick.com` | No |
| `NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL` | Leave blank to use `/programs/index.html` | No |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | No (safe in the browser *only* with Row Level Security on) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API | **Yes**, server only (used by the Stripe webhook) |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys | **Yes**, server only |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe → Developers → API keys | No |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Developers → Webhooks | **Yes**, server only |

Use Stripe **test mode** keys until everything works end to end.

### 2. Supabase (database and sign-in)

1. Create a Supabase project. In the SQL editor, run `supabase/schema.sql`.
   It creates the tables, plus a rule that stops two bookings from
   overlapping in time (a double booking is impossible even if two parents
   click at once).
2. Load the starting data: the packages from `data/packages.ts` and the gyms
   from `data/locations.ts`. Derrick then sets his real weekly openings in
   `/admin`. The sample schedule in `lib/data/seed.ts` is only for testing.
3. **Turn on Row Level Security** (see the note at the bottom of
   `schema.sql`) before going live. Public visitors may read packages, active
   gyms and openings. Parents may read only their own purchases and bookings.
   Only Derrick may change openings, time off, gyms and settings.
4. `npm install @supabase/supabase-js @supabase/ssr` and create a Supabase
   client.
5. In `lib/data/index.ts`, replace the body of each function with a
   Supabase query. Keep the function names, inputs and return types the same,
   and the pages won't need changes. Then delete `lib/data/store.ts`.
   - `completeCheckout`, `bookWithCredit` and `cancelBooking` change several
     rows together. Write each one as a database function (RPC) so it all
     succeeds or all fails.
   - Keep `lib/availability.ts` as is: it is pure logic with tests. Feed it
     the rows from Supabase.
   - Turn the database's overlap error into `DataError("SLOT_TAKEN")` so the
     "that time was just taken" message still appears.
6. **Sign-in:**
   - `lib/account-session.ts` and the email box in
     `components/account/AccountApp.tsx` become Supabase Auth (an emailed
     sign-in link or code).
   - `components/admin/AdminApp.tsx`'s "Enter as Derrick" button becomes a
     real sign-in that checks an admin role on the server. Remove the DEV ONLY
     banner in `app/admin/page.tsx` and the test-data panel in
     `components/admin/SettingsTab.tsx`.
7. `lib/hooks.ts` (`useDataVersion`) refreshes screens when data changes.
   Swap it for a Supabase Realtime subscription or a simple refetch.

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
   `STRIPE_WEBHOOK_SECRET`, then record the purchase and first booking with
   the Supabase service-role key (the same job `completeCheckout` does now).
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
2. Add the environment variables from the table above.
3. After you connect a domain, set `NEXT_PUBLIC_SITE_URL` to it so link
   previews, the sitemap and search engines use the right address.

## Before launch: items for Derrick

Each is marked with a `TODO` comment in the code (the ones that aren't Supabase or Stripe):

- Approve the Light, Standard and Elite descriptions (`data/packages.ts`).
- Elite Package session length: the source says both 60 and 75 minutes.
- Photos (hero, about, link preview) and a logo, if he has one.
- Email, phone and Instagram (footer, "no times available" messages).
- The "next steps" instructions on the confirmation page.
- His real weekly schedule (set in `/admin`).

## Credits

The link-preview image uses Barlow Condensed (`assets/fonts/`), under the SIL
Open Font License (`assets/fonts/OFL.txt`).
