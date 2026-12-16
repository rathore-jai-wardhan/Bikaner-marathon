import { getSettings, realSlotsLeft, shownSlots } from "../../../../lib/premium";

export const dynamic = "force-dynamic";

// GET /api/premium/slots -> { open, slotsLeft } (the number shown to visitors)
export async function GET() {
  const s = await getSettings();
  const real = await realSlotsLeft(s.total_slots);
  return Response.json(
    { open: s.is_open && real > 0, slotsLeft: shownSlots(real, s.display_offset) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
