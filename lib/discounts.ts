// Discount codes (e.g. ICAI20, ARMY26). The codes themselves live in the
// discount_codes table in Neon, so they never appear in the website's code or pages.
// Discount codes never apply to the 2K Fun Run.

export type DiscountKind = "percent" | "flat_price";
export type Discount = { code: string; label: string; kind: DiscountKind; value: number };

// Ambassador referral codes look like AMB-JAI3210 (tracking only, no discount)
export const REFERRAL_PATTERN = /^AMB-[A-Z]{2,20}[0-9]{4}$/;
// Any other code: capital letters, numbers and dashes
export const DISCOUNT_PATTERN = /^[A-Z0-9-]{3,30}$/;

export const is2K = (categoryName: string) => /^\s*2K\b/i.test(categoryName);

// Price after the discount, in paise, rounded DOWN to whole rupees.
// percent: value 20 = 20% off (₹299 -> ₹239). flat_price: value = the price in paise (25000 = ₹250).
export function discountedPrice(pricePaise: number, d: Pick<Discount, "kind" | "value">): number {
  if (d.kind === "flat_price") return Math.min(pricePaise, d.value);
  const raw = (pricePaise * (100 - d.value)) / 100;
  return Math.floor(raw / 100) * 100;
}
