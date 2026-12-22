import { sql } from "../../../../lib/db";
import { getSettings } from "../../../../lib/premium";

export const dynamic = "force-dynamic";

// GET /api/premium/categories -> the races for the Premium registration form, each at the
// flat Premium price. Display only: the server works the price out again on submit.
export async function GET() {
  const s = await getSettings();
  const rows = await sql`
    select id, name, max_age, tshirt_sizes from categories order by price_paise
  `;
  return Response.json(
    { categories: rows.map((c) => ({ ...c, price_paise: s.base_price_paise })) },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600" } }
  );
}
