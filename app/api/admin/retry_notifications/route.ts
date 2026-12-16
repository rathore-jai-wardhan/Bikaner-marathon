import { createHash, timingSafeEqual } from "crypto";
import { sql } from "../../../../lib/db";
import { sendNotifications } from "../../../../lib/notify";
import { sendPremiumConfirmation } from "../../../../lib/email";
import { registrationCode } from "../../../../lib/payment";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

// Compares secrets without leaking their length or content through timing
function sameSecret(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

// Re-sends any MISSING confirmation (email and/or WhatsApp) to confirmed runners,
// and any missing Premium Add-on confirmation email.
// Anything already sent is skipped, so it is safe to open this more than once.
// Usage: https://www.bikanermarathon.com/api/admin/resend-notifications?key=YOUR_ADMIN_SECRET
export async function GET(request: Request) {
  const secret = process.env.ADMIN_SECRET;
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!secret || secret.length < 16 || !sameSecret(key, secret)) {
    return new Response("Not found", { status: 404 });
  }

  const rows = await sql`
    select id from registrations
    where status in ('paid', 'confirmed_free')
      and (whatsapp_sent_at is null or confirmation_sent_at is null)
    order by created_at
    limit 50
  `;

  // One at a time, so we stay well inside WhatsApp's and Resend's rate limits
  for (const r of rows) {
    await sendNotifications(String(r.id));
  }

  // Premium Add-on emails that were never sent (or failed)
  const premiumRows = await sql`
    select id from premium_addons
    where status = 'paid' and confirmation_sent_at is null
    order by paid_at
    limit 50
  `;
  for (const p of premiumRows) {
    await sendPremiumConfirmation(String(p.id));
  }
  const premiumAfter = premiumRows.length
    ? await sql`
        select p.id, r.full_name, p.confirmation_sent_at, p.confirmation_email_error
        from premium_addons p join registrations r on r.id = p.registration_id
        where p.id = any(${premiumRows.map((p) => String(p.id))}::uuid[])
      `
    : [];

  const after = rows.length
    ? await sql`
        select id, full_name, confirmation_sent_at, whatsapp_sent_at, whatsapp_error
        from registrations
        where id = any(${rows.map((r) => String(r.id))}::uuid[])
        order by created_at
      `
    : [];

  return Response.json({
    attempted: rows.length,
    results: after.map((r) => ({
      code: registrationCode(String(r.id)),
      name: r.full_name,
      email: r.confirmation_sent_at ? "sent" : "NOT sent",
      whatsapp: r.whatsapp_sent_at ? "sent" : `NOT sent: ${r.whatsapp_error ?? "unknown"}`,
    })),
    premiumAttempted: premiumRows.length,
    premiumResults: premiumAfter.map((p) => ({
      premiumId: "BMP-" + String(p.id).slice(0, 8).toUpperCase(),
      name: p.full_name,
      email: p.confirmation_sent_at ? "sent" : `NOT sent: ${p.confirmation_email_error ?? "unknown"}`,
    })),
  });
}