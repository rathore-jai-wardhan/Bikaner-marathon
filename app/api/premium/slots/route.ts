import { getSettings, paidSlotsLeft, shownSlots } from "../../../../lib/premium";

export const dynamic = "force-dynamic";

// GET /api/premium/slots -> { open, slotsLeft } (the number shown to visitors)
// Vercel's CDN keeps the answer for 10 seconds and serves it instantly, refreshing it in the
// background, so visitors don't wait for the database to wake up. This number is display only:
// the real slot check happens on the server when an order is created.
export async function GET() {
  const s = await getSettings();
  const left = await paidSlotsLeft(s.total_slots); // only paid add-ons count here
  return Response.json(
    { open: s.is_open && left > 0, slotsLeft: shownSlots(left, s.display_offset) },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=10, stale-while-revalidate=300" } }
  );
}
