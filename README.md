# The Code Performance — Booking & Payments Site
 
A full-stack booking and payments website for **The Code Performance**, Derrick Brown's basketball skills training business, where up to four athletes train together for the same price, serving Boise, Meridian and Kuna, Idaho.
 
Customers pick a training package, choose a gym and an open time slot, agree to the policies, and pay online. The trainer manages his schedule, gyms, time off, bookings and payments from a private admin dashboard.
 
**Live site:** [derrick-brown-site.vercel.app](https://derrick-brown-site.vercel.app)
**Built by:** Jason Koval ([@jasonmkoval-png](https://github.com/jasonmkoval-png)) for a real client
 

 
---
 
## Why I built it
 
Derrick is a friend and a working basketball trainer. He was booking sessions by text and needed a professional site where athletes and parents could see his packages, book a time he's actually free, and pay up front. This was my first full-stack project and my first time building for a real client, from the first page through launch and handover.
 
---
 
## Tech stack
 
| Area | Tools |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Database & auth | Supabase (PostgreSQL, Row Level Security, magic-link sign-in) |
| Payments | Stripe Checkout + webhooks |
| Email | Resend (booking confirmations) |
| Testing | Vitest |
| Hosting | Vercel (auto-deploys from GitHub on every push), Vercel Firewall |
 
---
 
## Features
 
**For customers**
- Training packages with prices, including a "Best value" package; each paid package covers 1 to 4 athletes for the same price
- A free Assessment & Evaluation (one per client, enforced in the database) that books without going to Stripe
- Step-by-step booking flow: package → gym → open time → details → policies → payment
- Only shows times the trainer is actually available, in Boise (Mountain) time
- Secure payment on Stripe's hosted checkout page
- Confirmation page, confirmation email, and a calendar file (.ics) to add the session to their calendar
- Customer accounts with passwordless (magic-link) sign-in
- Request-a-gym form for sessions at a location not on the list
- 19 real testimonials with a paginated testimonials page
- FAQ, a policies page, and a required agreement checkbox before booking
- "Virtual Programs" section: the trainer's existing drill programs, redesigned with a video-game-style interface (his drill content kept word for word)
 
**For the trainer (admin dashboard)**
- Calendar of all bookings, plus manually adding sessions
- Weekly availability per gym, time off, and booking-notice settings
- Locations management
- Payments tab and gym requests inbox
 
---
 
## What I learned
 
### Building a real full-stack app
- How a Next.js app is organized: pages, reusable components, API routes and shared config
- Using TypeScript to catch mistakes before the site runs
- Building a responsive, mobile-first design in Tailwind (black, white and silver brand, custom logo)
 
### Databases and preventing double-booking
- Designing a PostgreSQL schema for packages, gyms, availability, bookings and payments
- Using **Postgres exclusion constraints and locks** so two people can never book the same time slot, even if they click Pay at the same moment
- **Temporary holds:** a slot is held while the customer is on the checkout page and released automatically if they don't pay
- **Row Level Security (RLS):** database rules so customers can only see their own data and only the admin can change the schedule
 
### Payments with Stripe
- Building the whole payment flow in Stripe **test mode** first, then handing it over to the client's own live Stripe account
- **Server-side pricing:** prices come from the server, never from the browser, so nobody can change what they pay
- **Webhooks:** Stripe tells the site when a payment succeeds; I verify the webhook signature so fake messages are rejected
- **Idempotency:** a payment is recorded only once even if Stripe sends the same event more than once
- Managing secret keys with environment variables, never in the code
 
### Time zones
- Storing times correctly and showing them in Boise time, so a customer in another time zone still sees the right slot
 
### Security
- Ran a security review of the site before launch
- **Rate limits** in the database (limits per email and per IP on forms and checkout) plus a **Vercel Firewall** rule to block spam
- **Security headers** to prevent clickjacking (other sites framing the pages)
- Two-factor login on every account that controls the business
 
### Deploying and working with a client
- Git and GitHub workflow: commit and push after every change
- Continuous deployment with Vercel, and setting environment variables for production
- Gathering feedback from the client, keeping a shared project log and request list, and handing ownership of Stripe, the domain and the Google Business Profile over to him
- Keeping marketing copy accurate to the client's real background
 
### Working with AI tools
I built this site by directing AI coding assistants (Claude and Claude Code): writing detailed specs, reviewing what they produced, testing it, and asking for changes. I made the product and design decisions, set up and connected every service, and worked to understand each part of the code well enough to explain it. I also gained experience working with different Claude skills mainly to design the interface and match Derrick's no non-sense personality and approach to training.
 
---
 
## Project structure
 
```
app/            Pages and API routes (booking, checkout, Stripe webhook, admin)
components/     UI pieces (home page sections, booking flow, admin dashboard, layout)
lib/            Site config, payments, data access, availability and time logic
data/           Editable content such as FAQ answers
supabase/       Database schema and SQL scripts (rate limits, test-data reset)
public/         Images, logos and the Virtual Programs page
```
 
---
 
## Running it locally
 
1. Install [Node.js](https://nodejs.org) (LTS).
2. Clone the repo and install packages:
   ```
   git clone https://github.com/jasonmkoval-png/derrick-brown-site.git
   cd derrick-brown-site
   npm install
   ```
3. Copy `.env.example` to `.env.local` and fill in your own Supabase, Stripe (test mode) and Resend keys.
4. Start the dev server:
   ```
   npm run dev
   ```
5. Open http://localhost:3000. Use Stripe's test card `4242 4242 4242 4242` to try a booking.
 
Run tests with `npm test`.
 
Full setup and deployment notes (database, environment variables, Stripe, security): **[SETUP.md](SETUP.md)**
 
---
 
## Next steps
- Custom domain
- Drill videos for the Virtual Programs as the trainer films them
- An admin page for adding video links without touching code
 
---
 
## Credits
The link-preview image uses Barlow Condensed, under the SIL Open Font License (`assets/fonts/OFL.txt`).
 
---
 
## Contact
Jason Koval · [GitHub](https://github.com/jasonmkoval-png)
jasonmkoval@gmail.com