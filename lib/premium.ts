import { sql } from "./db";
import { cleanPhone } from "./phone";
import { premiumDeadlinePassed } from "./premium_deadline";

// Premium comes two ways, sharing one pool of slots:
//  1. Add-on: an upgrade bought on top of an existing, confirmed registration.
//     Price = ₹2,999 minus what the runner already paid for their race.
//  2. Premium registration: a brand-new registration at a flat ₹2,999 (registrations.premium_purchase).
//     When it is paid, a paid premium_addons row is created for it (createPremiumForRegistration).

const HOLD_MINUTES = 15; // a slot is held while a payment is in progress

export type PremiumSettings = {
  base_price_paise: number;
  total_slots: number;
  display_offset: number;
  is_open: boolean;
};

export async function getSettings(): Promise<PremiumSettings> {
  const rows = await sql`
    select base_price_paise, total_slots, display_offset, is_open from premium_settings where id = 1
  `;
  const r = rows[0];
  if (!r) return { base_price_paise: 299900, total_slots: 0, display_offset: 0, is_open: false };
  return {
    base_price_paise: Number(r.base_price_paise),
    total_slots: Number(r.total_slots),
    display_offset: Number(r.display_offset),
    // Closed by the switch in Neon, or automatically once the deadline has passed
    is_open: Boolean(r.is_open) && !premiumDeadlinePassed(),
  };
}

// Real places left: paid ones and payments in progress (add-ons and new Premium registrations)
// all count as taken
export async function realSlotsLeft(totalSlots: number): Promise<number> {
  const rows = await sql`
    select
      (select count(*) from premium_addons
        where status = 'paid'
           or (status = 'pending' and created_at > now() - make_interval(mins => ${HOLD_MINUTES})))
      +
      (select count(*) from registrations
        where premium_purchase and status = 'pending'
          and created_at > now() - make_interval(mins => ${HOLD_MINUTES}))
      as n
  `;
  return Math.max(0, totalSlots - Number(rows[0].n));
}

// A paid Premium registration gets its own paid premium_addons row, so it counts as a Premium
// slot, is ticked as Premium on the registration, and gets the Premium email.
// Safe to call more than once: it never creates a second paid row.
export async function createPremiumForRegistration(registrationId: string, paymentId: string): Promise<void> {
  await sql`
    insert into premium_addons
      (registration_id, base_price_paise, credit_paise, amount_paise, status, razorpay_payment_id, paid_at)
    select r.id, r.amount_paise, 0, r.amount_paise, 'paid', ${paymentId}, now()
    from registrations r
    where r.id = ${registrationId}
      and r.premium_purchase
      and r.status = 'paid'
      and not exists (select 1 from premium_addons p where p.registration_id = r.id and p.status = 'paid')
  `;
}

// Slots left counting only completed payments. This is the number visitors see, so it only
// goes down once someone has actually paid (a started-but-unpaid payment doesn't change it).
export async function paidSlotsLeft(totalSlots: number): Promise<number> {
  const rows = await sql`select count(*)::int as n from premium_addons where status = 'paid'`;
  return Math.max(0, totalSlots - Number(rows[0].n));
}

// What visitors see: the real number minus your display offset, never below 1 while any are left
export function shownSlots(realLeft: number, offset: number): number {
  if (realLeft <= 0) return 0;
  return Math.max(1, realLeft - Math.max(0, offset));
}

// "BM-1A2B3C4D" -> "1a2b3c4d" (the first 8 characters of the registration's id)
export function parseRegistrationCode(input: string): string | null {
  const m = input.trim().toUpperCase().replace(/\s/g, "").match(/^(?:BM-?)?([0-9A-F]{8})$/);
  return m ? m[1].toLowerCase() : null;
}

export const premiumCode = (id: string) => "BMP-" + id.slice(0, 8).toUpperCase();

export type FoundRegistration = {
  id: string;
  firstName: string;
  categoryName: string;
  paidPaise: number;
};

// Finds a confirmed registration from its BM- code AND the mobile number used to register.
// Returns null for every kind of mismatch, so the reply never reveals which part was wrong.
export async function findRegistration(codeInput: string, phoneInput: string): Promise<FoundRegistration | null> {
  const prefix = parseRegistrationCode(codeInput);
  const phone = cleanPhone(phoneInput);
  if (!prefix || !/^[6-9]\d{9}$/.test(phone)) return null;
  const rows = await sql`
    select r.id, r.full_name, r.phone, r.amount_paise, c.name as category_name
    from registrations r
    join categories c on c.id = r.category_id
    where left(r.id::text, 8) = ${prefix}
      and r.status in ('paid', 'confirmed_free')
  `;
  const match = rows.find((r) => cleanPhone(String(r.phone ?? "")) === phone);
  if (!match) return null;
  return {
    id: String(match.id),
    firstName: String(match.full_name).trim().split(/\s+/)[0],
    categoryName: String(match.category_name),
    paidPaise: Number(match.amount_paise) || 0,
  };
}

export async function alreadyPremium(registrationId: string): Promise<boolean> {
  const rows = await sql`
    select 1 from premium_addons where registration_id = ${registrationId} and status = 'paid' limit 1
  `;
  return rows.length > 0;
}

export function priceFor(basePaise: number, paidPaise: number) {
  const credit = Math.min(Math.max(0, paidPaise), basePaise - 100); // always leaves at least ₹1 to pay
  return { base: basePaise, credit, amount: basePaise - credit };
}

export type PremiumPaidResult =
  | { result: "paid" | "already_paid"; addonId: string }
  | { result: "amount_mismatch" | "not_found" };

// Marks a premium add-on as paid. Safe to call more than once for the same payment.
export async function markPremiumPaid(orderId: string, paymentId: string, amountPaise: number | null): Promise<PremiumPaidResult> {
  const found = await sql`
    select id, status, amount_paise from premium_addons where razorpay_order_id = ${orderId}
  `;
  const p = found[0];
  if (!p) return { result: "not_found" };
  if (p.status === "paid") return { result: "already_paid", addonId: String(p.id) };
  if (amountPaise !== null && amountPaise !== Number(p.amount_paise)) {
    console.error("Premium amount mismatch", { orderId, paymentId });
    return { result: "amount_mismatch" };
  }
  try {
    const rows = await sql`
      update premium_addons
      set status = 'paid', razorpay_payment_id = ${paymentId}, paid_at = now()
      where id = ${p.id} and status <> 'paid'
      returning id
    `;
    if (rows.length > 0) return { result: "paid", addonId: String(p.id) };
    return { result: "already_paid", addonId: String(p.id) };
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      // This registration already had a paid add-on: second payment needs a manual refund
      console.error("DUPLICATE PREMIUM PAYMENT, refund needed", { orderId, paymentId });
      await sql`update premium_addons set razorpay_payment_id = ${paymentId} where id = ${p.id}`.catch(() => undefined);
      return { result: "not_found" };
    }
    throw err;
  }
}
