import { sql } from "../../../../lib/db";
import { DISCOUNT_PATTERN, REFERRAL_PATTERN } from "../../../../lib/discounts";

// GET /api/register/code?code=ICAI20
// Lets the form show the discounted price while the person is still filling it in.
// The final price is always worked out again on the server when they submit.
export async function GET(request: Request) {
  const code = (new URL(request.url).searchParams.get("code") ?? "").replace(/\s/g, "").toUpperCase();

  if (REFERRAL_PATTERN.test(code)) return Response.json({ type: "referral" });
  if (!DISCOUNT_PATTERN.test(code)) return Response.json({ type: "invalid" });

  const rows = await sql`
    select code, label, kind, value from discount_codes
    where code = ${code} and is_active = true
  `;
  if (rows.length === 0) return Response.json({ type: "invalid" });
  const r = rows[0];
  return Response.json({ type: "discount", code: r.code, label: r.label, kind: r.kind, value: r.value });
}
