import { sql } from "../../../../lib/db";
import { premiumCode } from "../../../../lib/premium";

export const dynamic = "force-dynamic";

// GET /api/premium/status?orderId=... -> used by the form if the browser lost track after paying
export async function GET(request: Request) {
  const orderId = new URL(request.url).searchParams.get("orderId") ?? "";
  if (!/^order_[A-Za-z0-9]+$/.test(orderId)) return Response.json({ status: "unknown" });
  const rows = await sql`select id, status from premium_addons where razorpay_order_id = ${orderId}`;
  const p = rows[0];
  if (!p) return Response.json({ status: "unknown" });
  return Response.json(
    { status: p.status, premiumCode: p.status === "paid" ? premiumCode(String(p.id)) : null },
    { headers: { "Cache-Control": "no-store" } }
  );
}
