import { alreadyPremium, findRegistration, getSettings, priceFor } from "../../../../lib/premium";

export const dynamic = "force-dynamic";

const NOT_FOUND =
  "We couldn't find a confirmed registration with this Registration ID and mobile number. Please check both and try again.";

// POST /api/premium/lookup { registrationId, phone }
// Confirms the registration and returns the price breakdown. Shows only the first name and race.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const code = typeof body.registrationId === "string" ? body.registrationId : "";
  const phone = typeof body.phone === "string" ? body.phone : "";

  const reg = await findRegistration(code, phone);
  if (!reg) return Response.json({ error: NOT_FOUND }, { status: 404 });
  if (await alreadyPremium(reg.id)) {
    return Response.json({ error: "This registration already has the Premium Add-on." }, { status: 409 });
  }
  const s = await getSettings();
  const price = priceFor(s.base_price_paise, reg.paidPaise);
  return Response.json({
    firstName: reg.firstName,
    category: reg.categoryName,
    basePaise: price.base,
    creditPaise: price.credit,
    amountPaise: price.amount,
  });
}
