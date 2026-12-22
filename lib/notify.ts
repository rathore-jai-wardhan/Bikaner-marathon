import { sql } from "./db";
import { sendConfirmation, sendPremiumConfirmation } from "./email";
import { sendWhatsAppConfirmation } from "./whatsapp";

// Sends the email and the WhatsApp message. They are independent: if one fails,
// the other still goes out, and a failure never undoes the registration.
export async function sendNotifications(registrationId: string): Promise<void> {
  const results = await Promise.allSettled([
    sendConfirmation(registrationId),
    sendWhatsAppConfirmation(registrationId),
  ]);
  for (const r of results) {
    if (r.status === "rejected") console.error("Notification error", r.reason);
  }

  // Premium registration: also send the Premium confirmation email (only once, it claims itself)
  try {
    const addons = await sql`
      select id from premium_addons
      where registration_id = ${registrationId} and status = 'paid' and confirmation_sent_at is null
    `;
    for (const a of addons) await sendPremiumConfirmation(String(a.id));
  } catch (err) {
    console.error("Premium notification error", err);
  }
}