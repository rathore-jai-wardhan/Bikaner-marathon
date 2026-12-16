import { sql } from "./db";
import { registrationCode } from "./payment";
import { PREMIUM_FEATURES } from "../components/premium_features";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sendViaResend(apiKey: string, body: Record<string, unknown>): Promise<Response> {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
}

// Sends the confirmation email once per registration.
export async function sendConfirmation(registrationId: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.log("Email is not configured yet, skipping confirmation email.");
    return;
  }

  // Claim the email so it can only be sent once
  const rows = await sql`
    update registrations as r
    set confirmation_sent_at = now()
    from categories as c
    where r.id = ${registrationId}
      and c.id = r.category_id
      and r.confirmation_sent_at is null
      and r.status in ('paid', 'confirmed_free')
    returning r.full_name, r.guardian_name, r.email, r.amount_paise,
              c.name as category_name
  `;
  const reg = rows[0];
  if (!reg) return;

  const code = registrationCode(registrationId);
  const greetingName = esc(String(reg.guardian_name ?? reg.full_name));
  const runner = esc(String(reg.full_name));
  const category = esc(String(reg.category_name));
  const paid =
    reg.amount_paise > 0 ? `Amount paid: Rs ${reg.amount_paise / 100}` : "Free registration";

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto;">
      <h2>Registration confirmed</h2>
      <p>Hello ${greetingName},</p>
      <p><strong>${runner}</strong> is registered for the <strong>${category}</strong>
      at the Bikaner Marathon on 27 December 2026.</p>
      <p><strong>Registration ID:</strong> ${code}<br/>${esc(paid)}</p>
      <p>We will share bib collection and race-day details closer to the date.
      Please keep this email for your records.</p>
      <p>See you at the start line!<br/>Team Bikaner Marathon</p>
    </div>`;

  const text =
    `Registration confirmed\n\n${runner} is registered for the ${category} ` +
    `at the Bikaner Marathon on 27 December 2026.\n` +
    `Registration ID: ${code}\n${paid}\n\n` +
    `We will share bib collection and race-day details closer to the date.`;

  const subject = `Registration confirmed: ${reg.category_name}, Bikaner Marathon 2026`;
  const templateId = process.env.RESEND_TEMPLATE_ID;

  // Values for the Resend template. The keys must match the variable names in
  // the Resend template exactly: {{RUNNER_NAME}}, {{RACE_CATEGORY}},
  // {{REGISTRATION_ID}}, {{PAYMENT_STATUS}}
  const templateVariables: Record<string, string> = {
    RUNNER_NAME: String(reg.full_name),
    RACE_CATEGORY: String(reg.category_name),
    REGISTRATION_ID: code,
    PAYMENT_STATUS: reg.amount_paise > 0 ? `Paid (Rs ${reg.amount_paise / 100})` : "No payment required",
  };

  try {
    let res: Response | null = null;

    // 1st choice: your designed template stored in Resend
    if (templateId) {
      res = await sendViaResend(apiKey, {
        from,
        to: [reg.email],
        subject,
        template: { id: templateId, variables: templateVariables },
      });
      if (!res.ok) {
        // Most likely a variable-name mismatch or an unpublished template.
        // Log Resend's reason, then fall back so the runner still gets an email.
        console.error(
          "Resend template email failed, sending built-in email instead:",
          res.status,
          await res.text().catch(() => "")
        );
        res = null;
      }
    }

    // Fallback: the simple built-in email below
    if (!res) {
      res = await sendViaResend(apiKey, { from, to: [reg.email], subject, html, text });
    }

    if (!res.ok) throw new Error(`Email provider said ${res.status}: ${await res.text().catch(() => "")}`);
  } catch (err) {
    console.error("Confirmation email failed", err);
    // Release the claim so it can be retried
    await sql`
      update registrations set confirmation_sent_at = null where id = ${registrationId}
    `.catch(() => undefined);
  }
}
// ===================== Premium Add-on confirmation email =====================
// Sent automatically after a Premium payment succeeds. The design lives in premiumEmailHtml below.
// Delivery is recorded on the premium_addons row (see neon-step6-premium-email-status.sql):
//   confirmation_email_status = 'sent' or 'failed', confirmation_email_id = Resend's email id,
//   confirmation_email_error = the reason when it failed, confirmation_sent_at = when it was sent.

const SITE_URL = (process.env.SITE_URL ?? "https://www.bikanermarathon.com").replace(/\/$/, "");

type PremiumEmailData = {
  greetingName: string;
  runner: string;
  category: string;
  registrationCode: string;
  premiumCode: string;
  amountRupees: number;
};

export function premiumEmailHtml(d: PremiumEmailData): string {
  const row = (label: string, value: string, strong = false) => `
    <tr>
      <td style="padding:9px 0;border-bottom:1px solid #f1e4d6;color:#8a776b;font-size:13px;">${label}</td>
      <td align="right" style="padding:9px 0;border-bottom:1px solid #f1e4d6;color:#3a3a3a;font-size:14px;${strong ? "font-weight:700;" : ""}">${value}</td>
    </tr>`;
  const benefits = PREMIUM_FEATURES.map(
    (f) => `
    <tr>
      <td valign="top" style="width:22px;padding:5px 0;color:#c8861e;font-size:13px;">&#9733;</td>
      <td style="padding:5px 0;color:#4a3a30;font-size:14px;line-height:1.5;">${esc(f)}</td>
    </tr>`
  ).join("");
  const rupees = d.amountRupees.toLocaleString("en-IN");

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Premium Add-on confirmed</title></head>
<body style="margin:0;padding:0;background:#f3e9df;">
<div style="display:none;max-height:0;overflow:hidden;">Your Premium Add-on is confirmed. Premium ID ${esc(d.premiumCode)}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3e9df;">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf6f1;border-radius:18px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
    <tr><td align="center" style="background:#8f3f22;padding:26px 20px 22px;">
      <img src="${SITE_URL}/email/logo.png" width="76" height="76" alt="Bikaner Marathon" style="display:block;border:0;border-radius:50%;">
      <div style="margin-top:12px;color:#f6dc96;font-size:11px;letter-spacing:4px;font-weight:bold;">&#9733; EXCLUSIVE &#9733;</div>
      <div style="margin-top:6px;color:#ffffff;font-size:24px;font-weight:bold;">Premium Add-on confirmed</div>
      <div style="margin-top:4px;color:#f1d9c7;font-size:13px;">Bikaji Bikaner Marathon &middot; Sunday, 27 December 2026</div>
    </td></tr>
    <tr><td style="height:6px;background:#e8a33d;background-image:linear-gradient(90deg,#f6dc96,#e8a33d);font-size:0;line-height:0;">&nbsp;</td></tr>

    <tr><td style="padding:26px 26px 6px;color:#3a3a3a;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px;">Hello ${esc(d.greetingName)},</p>
      <p style="margin:0;">Thank you for upgrading. <strong>${esc(d.runner)}</strong> is now a <strong>Premium Runner</strong>
      at the inaugural Bikaji Bikaner Marathon. Here are your details:</p>
    </td></tr>

    <tr><td style="padding:14px 26px 4px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1.5px solid #f1cf86;border-radius:14px;">
        <tr><td style="padding:8px 18px 10px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${row("Premium ID", `<span style="color:#8f3f22;font-weight:700;letter-spacing:1px;">${esc(d.premiumCode)}</span>`)}
            ${row("Runner", esc(d.runner))}
            ${row("Race", esc(d.category))}
            ${row("Registration ID", esc(d.registrationCode))}
            <tr>
              <td style="padding:10px 0 2px;color:#8a776b;font-size:13px;">Amount paid</td>
              <td align="right" style="padding:10px 0 2px;color:#3a3a3a;font-size:16px;font-weight:700;">&#8377;${rupees}</td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>

    <tr><td style="padding:22px 26px 4px;">
      <div style="color:#8f3f22;font-size:12px;letter-spacing:3px;font-weight:bold;">YOUR PREMIUM BENEFITS</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${benefits}</table>
    </td></tr>

    <tr><td style="padding:18px 26px 6px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff3d6;border-radius:12px;">
        <tr><td style="padding:14px 16px;color:#4a2408;font-size:14px;line-height:1.55;">
          <strong>At the Bib Expo:</strong> show this email (or your Premium ID) at the dedicated Premium counter.
          We will share the breakfast, hospitality area and race-day details with you closer to the date.
        </td></tr>
      </table>
    </td></tr>

    <tr><td style="padding:20px 26px 26px;color:#3a3a3a;font-size:15px;line-height:1.6;">
      See you at the start line!<br><strong>Team Bikaner Marathon</strong>
    </td></tr>

    <tr><td align="center" style="background:#2e2420;padding:18px 20px;color:#cbb8a9;font-size:12px;line-height:1.7;">
      Questions? Call <a href="tel:+918905270322" style="color:#f6dc96;text-decoration:none;">+91 89052 70322</a>
      or write to <a href="mailto:team@bikanerrunclub.in" style="color:#f6dc96;text-decoration:none;">team@bikanerrunclub.in</a><br>
      <a href="${SITE_URL}" style="color:#f6dc96;text-decoration:none;">bikanermarathon.com</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

// Sends the Premium Add-on confirmation email once per add-on.
export async function sendPremiumConfirmation(addonId: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return;

  // Claim the email so it can only be sent once
  const rows = await sql`
    update premium_addons as p
    set confirmation_sent_at = now()
    from registrations as r, categories as c
    where p.id = ${addonId}
      and r.id = p.registration_id
      and c.id = r.category_id
      and p.status = 'paid'
      and p.confirmation_sent_at is null
    returning r.id as registration_id, r.full_name, r.guardian_name, r.email, p.amount_paise,
              c.name as category_name
  `;
  const p = rows[0];
  if (!p) return;

  const premiumCode = "BMP-" + addonId.slice(0, 8).toUpperCase();
  const regCode = registrationCode(String(p.registration_id));
  const amountRupees = Number(p.amount_paise) / 100;
  const html = premiumEmailHtml({
    greetingName: String(p.guardian_name ?? p.full_name),
    runner: String(p.full_name),
    category: String(p.category_name),
    registrationCode: regCode,
    premiumCode,
    amountRupees,
  });
  const text =
    `Premium Add-on confirmed\n\n` +
    `${String(p.full_name)} is now a Premium Runner at the Bikaji Bikaner Marathon on 27 December 2026.\n\n` +
    `Premium ID: ${premiumCode}\nRace: ${String(p.category_name)}\nRegistration ID: ${regCode}\n` +
    `Amount paid: Rs ${amountRupees}\n\n` +
    `Your Premium benefits:\n` +
    PREMIUM_FEATURES.map((f) => `* ${f}`).join("\n") +
    `\n\nAt the Bib Expo, show this email (or your Premium ID) at the dedicated Premium counter.\n\n` +
    `See you at the start line!\nTeam Bikaner Marathon\n+91 89052 70322 | team@bikanerrunclub.in`;

  try {
    const res = await sendViaResend(apiKey, {
      from,
      to: [p.email],
      subject: `Premium Add-on confirmed (${premiumCode}): Bikaji Bikaner Marathon 2026`,
      html,
      text,
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
    const sent = (await res.json().catch(() => ({}))) as { id?: string };
    // Record the delivery (best effort: never undo a sent email because of this)
    await sql`
      update premium_addons
      set confirmation_email_status = 'sent', confirmation_email_id = ${sent.id ?? null},
          confirmation_email_error = null
      where id = ${addonId}
    `.catch((e) => console.error("Could not record premium email status", e));
  } catch (err) {
    console.error("Premium confirmation email failed", err);
    // Release the claim so it can be retried, and record why it failed
    await sql`
      update premium_addons
      set confirmation_sent_at = null, confirmation_email_status = 'failed',
          confirmation_email_error = ${String(err instanceof Error ? err.message : err).slice(0, 500)}
      where id = ${addonId}
    `.catch(() =>
      sql`update premium_addons set confirmation_sent_at = null where id = ${addonId}`.catch(() => undefined)
    );
  }
}
