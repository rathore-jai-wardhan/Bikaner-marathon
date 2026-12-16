import { sql } from "../../../../lib/db";
import { createOrder } from "../../../../lib/razorpay";
import { alreadyPremium, findRegistration, getSettings, priceFor, realSlotsLeft } from "../../../../lib/premium";

const SLOTS_BUSY =
  "All remaining Premium slots are being booked right now. If a payment isn't completed, a slot frees up within 15 minutes, so please try again shortly.";

export const dynamic = "force-dynamic";

// POST /api/premium/order { registrationId, phone }
// Checks everything again on the server, reserves a slot and creates the Razorpay order.
// The amount is always worked out here, never taken from the browser.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const code = typeof body.registrationId === "string" ? body.registrationId : "";
  const phone = typeof body.phone === "string" ? body.phone : "";

  const reg = await findRegistration(code, phone);
  if (!reg) {
    return Response.json(
      { error: "We couldn't find a confirmed registration with this Registration ID and mobile number." },
      { status: 404 }
    );
  }
  if (await alreadyPremium(reg.id)) {
    return Response.json({ error: "This registration already has the Premium Add-on." }, { status: 409 });
  }

  const s = await getSettings();
  if (!s.is_open) return Response.json({ error: "Premium Add-on sales are closed." }, { status: 409 });

  // Too many unfinished attempts for this registration? (slows abuse)
  const recent = await sql`
    select count(*)::int as n from premium_addons
    where registration_id = ${reg.id} and status = 'pending' and created_at > now() - interval '1 hour'
  `;
  if (Number(recent[0].n) >= 5) {
    return Response.json({ error: "Too many attempts. Please try again in an hour." }, { status: 429 });
  }

  const price = priceFor(s.base_price_paise, reg.paidPaise);

  // Reserve a slot only if one is really free. A payment that someone has started holds its slot
  // for 15 minutes, so two people can never pay for the last slot (the same check runs inside the insert).
  if ((await realSlotsLeft(s.total_slots)) <= 0) {
    return Response.json({ error: SLOTS_BUSY }, { status: 409 });
  }
  const rows = await sql`
    insert into premium_addons (registration_id, base_price_paise, credit_paise, amount_paise)
    select ${reg.id}::uuid, ${price.base}::integer, ${price.credit}::integer, ${price.amount}::integer
    where (
      select count(*) from premium_addons
      where status = 'paid' or (status = 'pending' and created_at > now() - interval '15 minutes')
    ) < ${s.total_slots}
    returning id
  `;
  if (rows.length === 0) {
    return Response.json({ error: SLOTS_BUSY }, { status: 409 });
  }
  const addonId = String(rows[0].id);

  try {
    const order = await createOrder({
      amountPaise: price.amount,
      receipt: addonId,
      notes: { kind: "premium_addon", premium_addon_id: addonId, registration_id: reg.id },
    });
    await sql`update premium_addons set razorpay_order_id = ${order.id} where id = ${addonId}`;
    return Response.json({
      order: { orderId: order.id, amount: price.amount, keyId: process.env.RAZORPAY_KEY_ID },
    });
  } catch (err) {
    console.error("Could not create Razorpay order (premium)", err);
    await sql`update premium_addons set status = 'failed' where id = ${addonId}`;
    return Response.json({ error: "Could not start the payment. Please try again." }, { status: 502 });
  }
}
