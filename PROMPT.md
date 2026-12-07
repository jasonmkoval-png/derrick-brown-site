## Role and goal

You are building the **personal training and booking site for Coach Derrick**, a basketball skills trainer in the Boise / Meridian, Idaho area. He already has a free training program site called **THE CODE** (static HTML files, described below). There is **no landing page yet**; you are building it from scratch next to THE CODE, without breaking THE CODE.

The finished product has two parts:

1. **Training site (new, the main landing page):** who Derrick is, his packages, his gyms, and a full booking flow where athletes buy a package and book in-person sessions on his calendar.
2. **Virtual Programs = THE CODE (existing):** the current training programs. They stay usable on their own as a standalone site, and the training site links to them through a **"Virtual Programs"** tab in the main navigation.

## The existing program files (THE CODE)

These files are in the `programs/` folder of this project. They are plain, self-contained HTML files (inline CSS and JS, no framework, no build step):

| File | What it is |
|---|---|
| `index.html` | THE CODE home: program cards (START, SHOOT, DRIBBLE; PIVOT, PASS, GUARD, 1v1 PLAY marked "In development"), searchable drill library, homework video link |
| `start.html` | START: Kindergarten 12-week program (36 workouts) |
| `shoot.html` | SHOOT Foundation: 12-week guided program |
| `shoot-mastery.html` | SHOOT self-paced mastery pathway (4 levels) |
| `shoot-path.html` | SHOOT Build/Develop/Perform guided plans + SHOOT FIX corrections |
| `dribble.html` | DRIBBLE guided training (4 levels × 12 weeks), coach video manager |
| `dribble-mastery.html` | DRIBBLE self-paced mastery pathway |

Rules for these files:
- **Do not edit, reformat, rename, or "clean up" them.** They are Derrick's finished content. The only exception: if a file is named `index (1).html`, rename it to `index.html` (every page links back to `index.html`).
- Keep all seven files **together in one folder with these exact names**. They link to each other with relative links (`index.html`, `shoot.html`, etc.), so moving one breaks the links.
- They store progress in the browser (localStorage/IndexedDB), embed YouTube videos, and link to a Google Form for homework. Leave all of that as is.
- Serve them as static files exactly as they are. For example, in Next.js put the folder at `public/programs/` so the home page is at `/programs/index.html`. Make sure `/programs` and `/programs/` also open the home page.
- If you notice bugs in them, list them for me in your summary instead of fixing them.

Payments (Stripe) and the database (Supabase) are **not** being built yet. Build the full UI and flow with mock data and clean seams so they can be connected later with minimal rewriting.

## Step 0 — Inspect before you build

Before writing any code:

1. Confirm the seven program files are in `programs/` and open `programs/index.html` to see how they look and link together.
2. Write me a short summary of what you found and your plan (stack, routes, folders) and **wait for my OK** before making changes.
3. Do not delete or rewrite existing program content. If you need to move the folder, move it intact.

**Stack:** there is no existing app framework, so create a new **Next.js (App Router) + TypeScript + Tailwind CSS** project in this folder for the training site, with THE CODE files served as static files inside it (see rules above). It must deploy easily (e.g. Vercel) and be ready for Supabase and Stripe.

I'm new to coding, so after each phase, tell me in plain language what changed and the exact command to run it locally so I can check it.

## Site structure

| Route | Purpose |
|---|---|
| `/` | Landing page: hero, about Derrick, approach, packages, locations, book CTA |
| `/book` | Multi-step booking flow (can also open from any package card) |
| `/book/confirmation` | Booking/purchase confirmation |
| `/account` | Athlete's view: remaining session credits and upcoming bookings (mock auth) |
| `/admin` | Derrick's dashboard: manage availability, locations, and see bookings (mock auth, clearly marked "dev only" for now) |
| Virtual Programs | Nav tab linking to THE CODE at `/programs/index.html`. Use a config value `NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL` (env variable) that defaults to `/programs/index.html`, so it can later point to a separate domain if THE CODE is hosted on its own. THE CODE pages keep their own look and do **not** get the training site's nav. |

Nav: **Logo/Coach Derrick · About · Packages · Locations · Virtual Programs · Book a Session (primary button)**. Mobile: hamburger menu, Book button always reachable.

## Design direction

Look and feel: **high-end, premium, professional, high-level athletics.** Think elite performance facility or a top sports brand, not a generic template. If a design skill or command such as `/immaculate` is available in this environment, use it for the UI. Either way, follow these rules:

- Dark, confident base (near-black / deep navy-charcoal) with one strong accent color used sparingly for CTAs and highlights. Clean white type. THE CODE already uses dark navy with a warm gold accent (around `#f9bd68` / `#e0bd78`); use a refined version of that gold as the accent so the two sites feel like one brand family, but make the training site look noticeably more premium.
- Bold, condensed athletic display font for headlines; highly readable sans-serif for body text.
- Generous spacing, strong grid, sharp hierarchy. Subtle motion only (fade/slide on scroll, button hover states); nothing gimmicky.
- Use tasteful placeholder images (court, ball, training) with clear `TODO: replace with Derrick's photos` comments. Do **not** use photos of real NBA players, team logos, or the Lakers logo.
- Fully responsive (most bookings will come from phones). Accessible: proper contrast, labels, keyboard navigation, alt text.
- Tone of all copy: professional, direct, motivating. No hype, no exaggeration.

## Content — About Derrick

### ⚠️ Accuracy rules (must follow exactly)

1. Derrick was **mentored by the 2010–11 Los Angeles Lakers staff**. He was **not** a member of the Lakers or any NBA organization. Never call him an NBA coach, Lakers coach, NBA scout, or former NBA staff. Never imply an official NBA role. Never use NBA or Lakers logos.
2. Derrick earned a **Division I scholarship at Cal Poly, San Luis Obispo for soccer, not basketball.** Never call him a former D1 basketball player or imply he played college basketball. Present him as a **former D1 athlete** who understands what high-level athletics demands.
3. Don't invent stats, testimonials, rankings, credentials, or client names. Where a section would need these, leave a clearly marked placeholder.

### Approved copy (use this, lightly edited for layout only)

**Coaching Experience**
Derrick was mentored by the 2010–11 Los Angeles Lakers staff and spent the summer of 2011 learning player scouting and development under their guidance. He has coached JV and Varsity high school basketball for both boys and girls, and brings ten years of experience as a personal trainer. His goal is to help every student-athlete become fundamentally sound.

**Athletic Background**
Derrick earned a Division I athletic scholarship to Cal Poly, San Luis Obispo, and made two starts as a freshman in the NCAA tournament before injuries cut his playing career short. That experience gives him a firsthand understanding of what it takes to compete at a high level — and a lifelong passion for basketball that now drives his career.

**Approach to Training**
*"Repetition is the mother of skill."*
Every session is built to get you as many quality reps as possible. Derrick develops the game from the ground up:
- **Feet:** footwork, triple threat
- **Hands:** shooting mechanics, passing, dribbling
- **Mind:** basketball IQ, attack mentality

His job is to help you build better fundamentals for a better on-court experience. Your job is your effort, focus, and application. Together, you **Get Better, Not Perfect.** With a growth mindset, mistakes are the best teacher.

**Tagline / closing line:** *Do Your Best, Forget the Rest.*

## Packages

Store packages in a single config/data file (e.g. `data/packages.ts`) shaped so it can later become a Supabase table. Every price shows **"+ applicable fees"**.

| Package | Athletes | Sessions | Session length | Price | Per session | Notes |
|---|---|---|---|---|---|---|
| Assessment & Evaluation | 1 | 1 | 45 min | $20 | — | 45 minutes of shooting, ball handling, footwork, and agility drills to assess the athlete's current skills, with specific feedback and guidance. Best starting point for new athletes. |
| Light Package | 1 | 5 | 60 min | $180 | $36/ea | Badge: **Recommended** (visually highlighted card) |
| Standard Package | 1 | 10 | 75 min | $350 | $35/ea | |
| Elite Package | Up to 4 | 12 | **75 min (see TODO)** | $350 | $29/ea | Small-group training |

`TODO` comment in the data file: *Elite Package source info says both "60 minute session length" and "Session Length: 75 minutes." Using 75 min until Derrick confirms.* Also note $350 / 12 = $29.17; display "$29/ea" as given.

Each package card shows: name, athlete count, number of sessions, session length, price, per-session price, short description, "+ applicable fees", and a **Book / Purchase** button that opens the booking flow with that package pre-selected.

## Locations

Store in `data/locations.ts` (editable by Derrick in `/admin`, since gyms may change):

1. **Prolab Basketball Facility** — 2007 S Saturn Way #1102, Boise, ID 83709
2. **Tomlinson South Meridian YMCA** — 5155 S Hillsdale Ave, Meridian, ID 83642
3. **West Boise YMCA** — 5959 N Discovery Wy, Boise, ID 83713

Show them on the landing page as location cards, each with a "Get Directions" link (Google Maps search URL built from the address; no API key needed).

## Booking flow (`/book`)

Multi-step, with a progress indicator and a persistent order summary (sidebar on desktop, collapsible bar on mobile):

1. **Choose package** (skipped if pre-selected)
2. **Choose location**
3. **Choose date and time** — calendar showing only Derrick's open slots at that location. Slot length matches the package's session length. Booked slots are unavailable. The athlete books their **first** session now; remaining sessions become credits to book later from `/account`.
4. **Athlete details** — parent/guardian name, email, phone; athlete name, age, skill level, and number of athletes (1 for most packages, up to 4 for Elite, with a name field per athlete); optional notes/goals.
5. **Review & pay** — summary of package, location, date/time, athletes, price, and a "Fees calculated at checkout" line. The **Pay** button calls a placeholder `createCheckoutSession()` function in `lib/payments.ts` that currently simulates success. Mark it clearly: `TODO: Stripe Checkout`.
6. **Confirmation** — booking details, add-to-calendar (.ics download), and next steps.

Validate every form field with clear inline errors. Handle "no available slots" gracefully.

## Derrick's calendar (`/admin`)

Derrick must be able to manage his own schedule:

- Set **weekly recurring availability** per location (e.g. Mon/Wed 4–8pm at Prolab).
- Add **one-off openings** and **block off dates** (vacations, tournaments).
- Set a **minimum booking notice** (e.g. 24 hours) and a **buffer between sessions**.
- See a **week/month view** of all bookings with athlete info.
- Add, edit, or deactivate locations.

The booking calendar generates open slots from these rules minus existing bookings. Put this logic in one place (e.g. `lib/availability.ts`) with unit tests, because it's the part most likely to have bugs (overlaps, session lengths, time zone). All times are **America/Boise (Mountain Time)**.

## Data layer (prepare for Supabase)

- Define TypeScript types for: `Package`, `Location`, `AvailabilityRule`, `BlockedTime`, `Booking`, `Athlete`, `Customer`, `Purchase`/`SessionCredit`.
- Put all data access behind one module (e.g. `lib/data/`) with functions like `getPackages()`, `getAvailableSlots()`, `createBooking()`. For now they use mock data persisted in localStorage. Later, only this module changes to Supabase.
- Include a `supabase/schema.sql` draft that matches these types (tables only, not run).
- Add a `.env.example` with placeholders: `NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. No real keys anywhere.

## Landing page sections (in order)

1. **Hero** — strong headline (e.g. "Build Your Game From the Ground Up"), one-line subhead about in-person skill training in Boise & Meridian, primary CTA "Book a Session", secondary CTA "Explore Virtual Programs".
2. **About Coach Derrick** — photo placeholder + approved copy above.
3. **Training Approach** — Feet / Hands / Mind as three feature cards, plus "Repetition is the mother of skill."
4. **Packages** — four cards, Light Package highlighted as Recommended.
5. **How It Works** — 3 steps: Choose a package → Pick a time and gym → Train.
6. **Locations** — three cards with directions.
7. **Virtual Programs teaser** — short section saying his training programs are free online, linking to the Virtual Programs site.
8. **Final CTA** — "Do Your Best, Forget the Rest." + Book button.
9. **Footer** — nav links, contact placeholder (`TODO: Derrick's email/phone/Instagram`), copyright.

## Build order (stop after each phase, summarize, and let me check)

1. Inspect project and propose plan (wait for OK).
2. Layout, nav, design system (colors, fonts, buttons, cards), and Virtual Programs link working.
3. Landing page with all content.
4. Data types, mock data layer, availability logic + tests.
5. Booking flow end to end with mock payment.
6. Admin calendar dashboard.
7. Account page (credits + upcoming bookings).
8. Polish: responsive pass, accessibility pass, loading/empty/error states, SEO metadata (title, description, Open Graph).

## Definition of done

- `npm run dev` runs with no errors; `npm run build` succeeds; tests pass.
- All seven THE CODE files are unchanged (byte for byte, apart from the `index.html` rename if needed), reachable via the Virtual Programs tab, and every link between them still works, including "← THE CODE home".
- A visitor on a phone can pick any package, choose a gym and an open time, enter details, "pay," and see a confirmation.
- Derrick can set availability in `/admin` and see it change the slots offered in `/book`.
- No copy anywhere calls Derrick an NBA coach or a D1 basketball player.
- All Stripe/Supabase seams are marked with `TODO` comments, and a short `README` section explains how to connect them later.
