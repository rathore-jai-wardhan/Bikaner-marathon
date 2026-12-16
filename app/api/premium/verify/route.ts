import { after } from "next/server";
import { verifyCheckoutSignature } from "../../../../lib/razorpay";
import { markPremiumPaid, premiumCode } from "../../../../lib/premium";
import { sendPremiumConfirmation } from "../../../../lib/email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// POST /api/premium/verify { orderId, paymentId, signature } (the receipt Razorpay gives the browser)
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { orderId, paymentId, signature } = body as Record<string, unknown>;
  if (typeof orderId !== "string" || typeof paymentId !== "string" || typeof signature !== "string") {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!verifyCheckoutSignature(orderId, paymentId, signature)) {
    return Response.json({ error: "We could not verify this payment." }, { status: 400 });
  }
  const r = await markPremiumPaid(orderId, paymentId, null);
  if (r.result === "paid" || r.result === "already_paid") {
    const id = r.addonId;
    after(() => sendPremiumConfirmation(id));
    return Response.json({ ok: true, premiumCode: premiumCode(id) });
  }
  return Response.json(
    { error: "We could not match your payment yet. Please do not pay again. If money was deducted, contact the organisers." },
    { status: 404 }
  );
}
