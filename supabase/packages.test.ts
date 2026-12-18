/**
 * The new packages, the free Assessment & Evaluation, and what existing
 * customers keep, tested against the real SQL (schema.sql and
 * update-packages.sql) in a test database. See test-db.ts.
 */
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { getAvailableSlots } from "@/lib/availability";
import { addDays, toLocalDate } from "@/lib/time";
import type { AvailabilityRule } from "@/lib/types";
import { athletes, bookingArgs, call, freshDb, hintOf, prolabSlots, signIn, sqlFile } from "./test-db";

type Pkg = {
  id: string;
  sessions: number;
  session_minutes: number;
  price_cents: number;
  athletes_min: number;
  athletes_max: number;
  badge: string | null;
  value_tag: string | null;
  note: string | null;
  description: string;
};

const minutes = (row: { start_at: Date; end_at: Date }) => (row.end_at.getTime() - row.start_at.getTime()) / 60_000;

async function booking(db: PGlite, id: string) {
  return (await db.query<{ start_at: Date; end_at: Date; status: string; credit_id: string | null }>(
    "select start_at, end_at, status, credit_id from public.bookings where id = $1",
    [id],
  )).rows[0];
}

let db: PGlite;
let slots: string[];
beforeEach(async () => {
  db = await freshDb();
  slots = prolabSlots(30);
}, 30_000);

describe("the packages", () => {
  it("are the new sessions, prices and athlete limits, all 60 minutes", async () => {
    const rows = (await db.query<Pkg>("select * from public.packages where active order by sort_order")).rows;
    expect(rows.map((p) => [p.id, p.sessions, p.session_minutes, p.price_cents, p.athletes_min, p.athletes_max])).toEqual([
      ["assessment", 1, 60, 0, 1, 1],
      ["light", 4, 60, 20000, 1, 1],
      ["standard", 8, 60, 36000, 1, 1],
      ["elite", 12, 60, 48000, 1, 1],
    ]);
    expect(rows.find((p) => p.id === "light")?.badge).toBe("Recommended");
    expect(rows.find((p) => p.id === "elite")?.value_tag).toBe("Best value");
    for (const p of rows) {
      expect(`${p.description} ${p.note ?? ""}`).not.toMatch(/one-on-one|small-group|small group|up to (4|four)|individual/i);
    }
  });

  it("the migration sets the same packages as schema.sql", async () => {
    const before = (await db.query("select * from public.packages order by id")).rows;
    await db.exec(sqlFile("update-packages.sql")); // also safe to run on a new database
    expect((await db.query("select * from public.packages order by id")).rows).toEqual(before);
  });

  it("every package offers 60-minute slots on the booking calendar", async () => {
    const rows = (await db.query<Pkg>("select * from public.packages where active")).rows;
    const rules: AvailabilityRule[] = [
      { id: "mon", locationId: "prolab", kind: "weekly", weekday: 1, startTime: "16:00", endTime: "20:00", active: true },
    ];
    const settings = { minNoticeHours: 24, bufferMinutes: 15, slotIntervalMinutes: 30, maxAdvanceDays: 60 };
    const today = toLocalDate(new Date());
    for (const p of rows) {
      const found = getAvailableSlots({
        locationId: "prolab",
        durationMinutes: p.session_minutes,
        fromDate: today,
        toDate: addDays(today, 14),
        now: new Date(),
        rules,
        blocked: [],
        bookings: [],
        settings,
      });
      expect(found.length, p.id).toBeGreaterThan(0);
      for (const s of found) expect((Date.parse(s.end) - Date.parse(s.start)) / 60_000, p.id).toBe(60);
    }
  });

  it("every package's first booking is 60 minutes long", async () => {
    const free = await call<{ booking_id: string }>(db, "book_free_assessment", {
      ...bookingArgs("assessment", slots[0]),
      p_agreed_to_policies: true,
    });
    expect(minutes(await booking(db, free.booking_id))).toBe(60);
    for (const [i, id] of ["light", "standard", "elite"].entries()) {
      const held = await call<{ booking_id: string }>(db, "start_checkout", bookingArgs(id, slots[i + 1]));
      expect(minutes(await booking(db, held.booking_id)), id).toBe(60);
    }
  });
});

describe("paid packages", () => {
  it("take one athlete; a second is refused", async () => {
    for (const [n, id] of ["light", "standard", "elite"].entries()) {
      const r = await call<{ amount_cents: number }>(db, "start_checkout", bookingArgs(id, slots[n * 2], { p_email: `fam${n}@example.com` }));
      expect(r.amount_cents, id).toBeGreaterThan(0);
      const two = call(db, "start_checkout", bookingArgs(id, slots[n * 2 + 1], { p_athletes: athletes(2) }));
      expect(await hintOf(two), id).toBe("VALIDATION");
    }
  });

  it('save the optional "bringing anyone?" answer on the first booking', async () => {
    const yes = await call<{ booking_id: string }>(
      db,
      "start_checkout",
      bookingArgs("light", slots[0], { p_bringing_others: true, p_bringing_note: "  2 teammates: Jake and Mia " }),
    );
    const no = await call<{ booking_id: string }>(
      db,
      "start_checkout",
      bookingArgs("standard", slots[1], { p_email: "b@example.com", p_bringing_others: false, p_bringing_note: "ignored" }),
    );
    const skipped = await call<{ booking_id: string }>(db, "start_checkout", bookingArgs("elite", slots[2], { p_email: "c@example.com" }));
    const answers = await db.query("select id, bringing_others, bringing_note from public.bookings where id in ($1, $2, $3)", [
      yes.booking_id,
      no.booking_id,
      skipped.booking_id,
    ]);
    const byId = Object.fromEntries(answers.rows.map((r) => [(r as { id: string }).id, r]));
    expect(byId[yes.booking_id]).toMatchObject({ bringing_others: true, bringing_note: "2 teammates: Jake and Mia" });
    expect(byId[no.booking_id]).toMatchObject({ bringing_others: false, bringing_note: null });
    expect(byId[skipped.booking_id]).toMatchObject({ bringing_others: null, bringing_note: null });
  });

  it("checkout charges the price in the packages table and keeps the session count and length", async () => {
    await db.query("update public.packages set price_cents = 12345 where id = 'light'");
    const r = await call<{ purchase_id: string; amount_cents: number }>(db, "start_checkout", bookingArgs("light", slots[0]));
    expect(r.amount_cents).toBe(12345);
    const p = (await db.query("select amount_cents, sessions, session_minutes, status from public.purchases where id = $1", [r.purchase_id]))
      .rows[0];
    expect(p).toEqual({ amount_cents: 12345, sessions: 4, session_minutes: 60, status: "pending" });
  });

  it("an existing purchase with several athletes still books all of them", async () => {
    // Bought while Elite allowed 4 athletes...
    await db.query("update public.packages set athletes_max = 4 where id = 'elite'");
    const held = await call<{ purchase_id: string; booking_id: string }>(
      db,
      "start_checkout",
      bookingArgs("elite", slots[0], { p_athletes: athletes(4) }),
    );
    await call(db, "confirm_checkout", { p_purchase_id: held.purchase_id, p_stripe_checkout_session_id: "cs_test_x" });
    // ...then every package became one athlete per booking.
    await db.query("update public.packages set athletes_max = 1");
    await signIn(db, "pat@example.com");
    const next = await call<{ athlete_ids: string[]; bringing_others: boolean; bringing_note: string }>(db, "book_with_credit", {
      p_purchase_id: held.purchase_id,
      p_location_id: "prolab",
      p_start: slots[1],
      p_bringing_others: true,
      p_bringing_note: "their cousin",
    });
    expect(next.athlete_ids).toHaveLength(4);
    expect(next).toMatchObject({ bringing_others: true, bringing_note: "their cousin" });
    const credits = (await db.query("select count(*)::int as n from public.session_credits where purchase_id = $1", [held.purchase_id]))
      .rows[0];
    expect(credits).toEqual({ n: 12 });
  });

  it("a free package can never start a Stripe checkout", async () => {
    expect(await hintOf(call(db, "start_checkout", bookingArgs("assessment", slots[0])))).toBe("VALIDATION");
  });
});

describe("the free assessment", () => {
  const book = (start: string, over: Record<string, unknown> = {}) =>
    call<{ purchase_id: string; booking_id: string }>(db, "book_free_assessment", {
      ...bookingArgs("assessment", start),
      p_agreed_to_policies: true,
      ...over,
    });

  it("is booked and confirmed straight away, with no payment", async () => {
    const r = await book(slots[0]);
    const b = await booking(db, r.booking_id);
    expect(b.status).toBe("confirmed");
    expect(b.credit_id).not.toBeNull();
    const p = (await db.query<{ amount_cents: number; status: string; stripe_checkout_session_id: string | null; policies_accepted_at: Date | null }>(
      "select amount_cents, status, stripe_checkout_session_id, policies_accepted_at from public.purchases where id = $1",
      [r.purchase_id],
    )).rows[0];
    expect(p.amount_cents).toBe(0);
    expect(p.status).toBe("paid");
    expect(p.stripe_checkout_session_id).toBeNull();
    expect(p.policies_accepted_at).not.toBeNull();
    const credit = (await db.query("select status from public.session_credits where purchase_id = $1", [r.purchase_id])).rows;
    expect(credit).toEqual([{ status: "booked" }]);
  });

  it("needs the policies accepted", async () => {
    expect(await hintOf(book(slots[0], { p_agreed_to_policies: false }))).toBe("VALIDATION");
  });

  it("refuses a paid package", async () => {
    expect(await hintOf(call(db, "book_free_assessment", { ...bookingArgs("light", slots[0]), p_agreed_to_policies: true }))).toBe(
      "VALIDATION",
    );
  });

  it("checks the time is free like any booking", async () => {
    await book(slots[0]);
    expect(await hintOf(book(slots[0], { p_email: "other@example.com" }))).toBe("SLOT_TAKEN");
  });

  it("is one per client, whatever the capitalization or spaces in the email", async () => {
    await book(slots[0], { p_email: "Sam.Parent@Example.com" });
    for (const email of ["sam.parent@example.com", "  SAM.PARENT@EXAMPLE.COM ", "Sam.Parent@example.COM"]) {
      expect(await hintOf(book(slots[1], { p_email: email })), email).toBe("ALREADY_USED");
    }
    // Someone else can still book theirs.
    await expect(book(slots[1], { p_email: "someone.else@example.com" })).resolves.toBeTruthy();
  });

  it("is one per signed-in account too, even with a different email typed in", async () => {
    await book(slots[0], { p_email: "typed@example.com", p_signed_in_email: "Account@Example.com" });
    const again = book(slots[1], { p_email: "another-typed@example.com", p_signed_in_email: "account@example.com" });
    expect(await hintOf(again)).toBe("ALREADY_USED");
    // The email typed the first time is used up as well.
    expect(await hintOf(book(slots[1], { p_email: "TYPED@example.com" }))).toBe("ALREADY_USED");
  });

  it("the database itself refuses a second one for the same email", async () => {
    const r = await book(slots[0]);
    const insert = db.query("insert into public.free_assessment_claims (email, purchase_id) values ('pat@example.com', $1)", [
      r.purchase_id,
    ]);
    await expect(insert).rejects.toThrow(/duplicate key/);
  });

  it("cancelled in time: the session goes back to rebook, but there's no second free one", async () => {
    const r = await book(slots[0]);
    await signIn(db, "pat@example.com");
    await call(db, "cancel_booking", { p_booking_id: r.booking_id });
    expect(await hintOf(book(slots[1]))).toBe("ALREADY_USED");
    const rebooked = await call<{ start_at: string; end_at: string }>(db, "book_with_credit", {
      p_purchase_id: r.purchase_id,
      p_location_id: "prolab",
      p_start: slots[2],
    });
    expect((Date.parse(rebooked.end_at) - Date.parse(rebooked.start_at)) / 60_000).toBe(60);
  });
});

describe("customers who bought the OLD packages (update-packages.sql)", () => {
  it("keep exactly what they paid for; an old paid assessment counts as their one", async () => {
    // Put the database back the way it was before this change: old packages,
    // and purchases that don't have their own session count yet.
    await db.exec(`
      alter table public.purchases alter column sessions drop not null;
      alter table public.purchases alter column session_minutes drop not null;
      update public.packages set sessions = 5,  session_minutes = 60, price_cents = 18000, athletes_max = 1 where id = 'light';
      update public.packages set sessions = 10, session_minutes = 75, price_cents = 35000, athletes_max = 1 where id = 'standard';
      update public.packages set sessions = 1,  session_minutes = 45, price_cents = 2000 where id = 'assessment';
      update public.packages set session_minutes = 75, price_cents = 35000, athletes_max = 4 where id = 'elite';
    `);
    // An Elite bought for 4 athletes.
    const elite = await call<{ purchase_id: string }>(
      db,
      "start_checkout",
      bookingArgs("elite", slots[5], { p_email: "old.elite@example.com", p_athletes: athletes(4) }),
    );
    await call(db, "confirm_checkout", { p_purchase_id: elite.purchase_id, p_stripe_checkout_session_id: "cs_test_el" });
    // A paid Standard (10 × 75 min) with its first session booked.
    const standard = await call<{ purchase_id: string; booking_id: string }>(
      db,
      "start_checkout",
      bookingArgs("standard", slots[0], { p_email: "old.standard@example.com" }),
    );
    await call(db, "confirm_checkout", { p_purchase_id: standard.purchase_id, p_stripe_checkout_session_id: "cs_test_std" });
    // A Light checkout someone is paying for on Stripe right now (old: 5 sessions).
    const light = await call<{ purchase_id: string }>(db, "start_checkout", bookingArgs("light", slots[1], { p_email: "paying@example.com" }));
    // A $20 assessment someone paid for.
    const assess = await call<{ purchase_id: string }>(
      db,
      "start_checkout",
      bookingArgs("assessment", slots[2], { p_email: "Old.Assessment@Example.com" }),
    );
    await call(db, "confirm_checkout", { p_purchase_id: assess.purchase_id, p_stripe_checkout_session_id: "cs_test_as" });
    await db.exec(`
      update public.purchases set sessions = null, session_minutes = null;
      delete from public.free_assessment_claims;
    `);
    const oldBooking = await booking(db, standard.booking_id);

    await db.exec(sqlFile("update-packages.sql"));

    // The new packages are live...
    const pkgs = (await db.query<Pkg>("select id, sessions, session_minutes, price_cents from public.packages order by sort_order")).rows;
    expect(pkgs.map((p) => [p.id, p.sessions, p.session_minutes, p.price_cents])).toEqual([
      ["assessment", 1, 60, 0],
      ["light", 4, 60, 20000],
      ["standard", 8, 60, 36000],
      ["elite", 12, 60, 48000],
    ]);
    // ...the booked session didn't move...
    expect(await booking(db, standard.booking_id)).toEqual(oldBooking);
    // ...the rest of the Standard are still 75 minutes, and there are still 10...
    await signIn(db, "old.standard@example.com");
    const next = await call<{ start_at: string; end_at: string }>(db, "book_with_credit", {
      p_purchase_id: standard.purchase_id,
      p_location_id: "prolab",
      p_start: slots[3],
    });
    expect((Date.parse(next.end_at) - Date.parse(next.start_at)) / 60_000).toBe(75);
    const credits = await db.query("select count(*)::int as n from public.session_credits where purchase_id = $1", [standard.purchase_id]);
    expect(credits.rows[0]).toEqual({ n: 10 });
    // ...the Light being paid for right now still gets its 5 sessions at the price shown on Stripe...
    await call(db, "confirm_checkout", { p_purchase_id: light.purchase_id, p_stripe_checkout_session_id: "cs_test_light" });
    const lightRow = await db.query("select amount_cents, sessions from public.purchases where id = $1", [light.purchase_id]);
    expect(lightRow.rows[0]).toEqual({ amount_cents: 18000, sessions: 5 });
    const lightCredits = await db.query("select count(*)::int as n from public.session_credits where purchase_id = $1", [light.purchase_id]);
    expect(lightCredits.rows[0]).toEqual({ n: 5 });
    // ...the Elite bought for 4 athletes still books all 4, at 75 minutes...
    await signIn(db, "old.elite@example.com");
    const eliteNext = await call<{ athlete_ids: string[]; start_at: string; end_at: string }>(db, "book_with_credit", {
      p_purchase_id: elite.purchase_id,
      p_location_id: "prolab",
      p_start: slots[6],
    });
    expect(eliteNext.athlete_ids).toHaveLength(4);
    expect((Date.parse(eliteNext.end_at) - Date.parse(eliteNext.start_at)) / 60_000).toBe(75);
    // ...and whoever paid $20 for an assessment has had their one.
    const again = call(db, "book_free_assessment", {
      ...bookingArgs("assessment", slots[4], { p_email: "old.assessment@example.com" }),
      p_agreed_to_policies: true,
    });
    expect(await hintOf(again)).toBe("ALREADY_USED");
  });
});

describe("attendance (Derrick's records)", () => {
  it("only Derrick can see or change it; customers can't read it at all", async () => {
    const held = await call<{ purchase_id: string; booking_id: string }>(db, "start_checkout", bookingArgs("light", slots[0]));
    await call(db, "confirm_checkout", { p_purchase_id: held.purchase_id, p_stripe_checkout_session_id: "cs_test_att" });
    await db.query("insert into public.session_attendance (booking_id, attended) values ($1, 3)", [held.booking_id]);

    // The customer, signed in, sees their booking but not the attendance.
    await signIn(db, "pat@example.com");
    await db.exec("set role authenticated");
    expect((await db.query("select id from public.bookings")).rows).toHaveLength(1);
    expect((await db.query("select * from public.session_attendance")).rows).toHaveLength(0);
    await expect(
      db.query("insert into public.session_attendance (booking_id, attended) values ($1, 9)", [held.booking_id]),
    ).rejects.toThrow();
    await db.exec("reset role");

    // Derrick sees it and can change it.
    await signIn(db, "apttmh.db@gmail.com");
    await db.exec("set role authenticated");
    expect((await db.query("select attended from public.session_attendance")).rows).toEqual([{ attended: 3 }]);
    await db.query("update public.session_attendance set attended = 2 where booking_id = $1", [held.booking_id]);
    expect((await db.query("select attended from public.session_attendance")).rows).toEqual([{ attended: 2 }]);
    await db.exec("reset role");
  });

  it("works for sessions Derrick added himself, and changes nothing about the booking", async () => {
    await db.query(
      "insert into public.admin_sessions (id, athlete_name, location_id, start_at, end_at) values ('m1', 'Sam', 'prolab', $1, $2)",
      [slots[0], new Date(Date.parse(slots[0]) + 3_600_000).toISOString()],
    );
    await db.query("insert into public.session_attendance (admin_session_id, attended) values ('m1', 4)");
    await expect(db.query("insert into public.session_attendance (attended) values (1)")).rejects.toThrow(/check/);
    await expect(db.query("insert into public.session_attendance (admin_session_id, attended) values ('m1', 51)")).rejects.toThrow();
  });
});
