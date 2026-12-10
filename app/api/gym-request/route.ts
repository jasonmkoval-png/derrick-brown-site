import { parseGymRequest, validateGymRequest } from "@/lib/gym-request";
import { sendGymRequestEmail } from "@/lib/server/notify";
import { supabaseAdmin } from "@/lib/server/supabase-admin";
import { normalizePhone } from "@/lib/validation";

/**
 * POST /api/gym-request: the "request a different gym" form.
 * Saves the request (Derrick sees it in the admin Requests tab) and emails
 * him a copy if email is set up. Answers { ok: true } or { ok: false, message }.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  // A hidden field that people never see. Spam bots fill in every field:
  // pretend it worked and save nothing.
  if (body && typeof body.website === "string" && body.website.trim() !== "") {
    return Response.json({ ok: true });
  }

  const draft = parseGymRequest(body);
  if (!draft || Object.keys(validateGymRequest(draft)).length > 0) {
    return Response.json({ ok: false, message: "Some details are missing. Please check the form and try again." }, { status: 400 });
  }

  const row = {
    name: draft.name.trim(),
    email: draft.email.trim().toLowerCase(),
    phone: normalizePhone(draft.phone) ?? draft.phone.trim(),
    gym_name: draft.gymName.trim(),
    gym_address: draft.gymAddress.trim(),
    preferred_times: draft.preferredTimes.trim() || null,
    notes: draft.notes.trim() || null,
  };

  try {
    const { error } = await supabaseAdmin().from("gym_requests").insert(row);
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("[gym request] could not save", err);
    return Response.json(
      { ok: false, message: "Something went wrong sending your request. Please try again, or contact Derrick directly." },
      { status: 500 },
    );
  }

  await sendGymRequestEmail({
    name: row.name,
    email: row.email,
    phone: row.phone,
    gymName: row.gym_name,
    gymAddress: row.gym_address,
    preferredTimes: row.preferred_times ?? "",
    notes: row.notes ?? "",
  });
  return Response.json({ ok: true });
}
