import { z } from "zod";
import { after } from "next/server";
import { sql } from "../../../lib/db";
import { STATES } from "../../../lib/state";
import { createOrder } from "../../../lib/razorpay";
import { registrationCode } from "../../../lib/payment";
import { sendNotifications } from "../../../lib/notify";
import { cleanPhone, isValidPhone } from "../../../lib/phone";
import { BLOOD_GROUPS, cityProblem, emailProblem, MIN_AGE, nameProblem, tidy } from "../../../lib/validate";
import { DISCOUNT_PATTERN, REFERRAL_PATTERN, discountedPrice, is2K, type DiscountKind } from "../../../lib/discounts";
import { REGISTRATIONS_CLOSED } from "../../../lib/registration_status";
import { getSettings, realSlotsLeft } from "../../../lib/premium";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Race day. Used to work out each runner's age. Please confirm the date.
const EVENT_DATE = "2026-12-27";

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function ageOn(dob: string, onDate: string): number {
  const [by, bm, bd] = dob.split("-").map(Number);
  const [ey, em, ed] = onDate.split("-").map(Number);
  let age = ey - by;
  if (em < bm || (em === bm && ed < bd)) age--;
  return age;
}

// The code field takes either an ambassador referral code (AMB-JAI3210, tracking only)
// or a discount code (ICAI20, ARMY26, ...). Patterns are in lib/discounts.ts.
const REFERRAL_FORMAT_MESSAGE =
  "Enter a valid code";

const schema = z.object({
  categoryId: z.string().trim().min(1).max(10),
  fullName: z
    .string()
    .transform(tidy)
    .superRefine((v, ctx) => {
      const p = nameProblem(v, "runner's name");
      if (p) ctx.addIssue({ code: "custom", message: p });
    }),
  dateOfBirth: z.string().refine(isRealDate, "Please enter a valid date of birth."),
  gender: z.enum(["male", "female", "other"]),
  // Runner's own contact. Only used when the runner is 18 or older on race day.
  phone: z.string().trim().max(30).default(""),
  email: z.string().trim().toLowerCase().max(200).default(""),
  city: z
    .string()
    .transform(tidy)
    .superRefine((v, ctx) => {
      const p = cityProblem(v);
      if (p) ctx.addIssue({ code: "custom", message: p });
    }),
  state: z
    .string()
    .refine((v) => STATES.includes(v), "Please choose your state."),
  tshirtSize: z.string().trim().min(1).max(10),
  emergencyName: z.string().max(200).default("").transform(tidy),
  emergencyPhone: z.string().trim().max(30).default(""),
  bloodGroup: z.enum(BLOOD_GROUPS, { message: "Please select the blood group." }),
  guardianName: z.string().max(200).default("").transform(tidy),
  guardianPhone: z.string().trim().max(30).default(""),
  guardianEmail: z.string().trim().toLowerCase().max(200).default(""),
  // Optional code: an ambassador referral code (AMB- + first name + last 4 digits of their
  // phone, e.g. AMB-JAI3210, tracking only) or a discount code from the discount_codes table.
  referralCode: z
    .string()
    .max(40)
    .default("")
    .transform((v) => v.replace(/\s/g, "").toUpperCase())
    .refine((v) => v === "" || REFERRAL_PATTERN.test(v) || DISCOUNT_PATTERN.test(v), REFERRAL_FORMAT_MESSAGE),
  // Premium registration (from the /premium page): flat Premium price, no codes,
  // allowed even after normal registrations close. Shares the Premium slots.
  premium: z.boolean().default(false),
  consentTerms: z
    .boolean()
    .refine((v) => v === true, "Please accept the Terms, Privacy and Refund policies to continue."),
});

export async function POST(request: Request) {
  // Read what the form sent
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  // Check 1: is the data valid?
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return Response.json(
      { error: issue.message, field: String(issue.path[0] ?? "") },
      { status: 400 }
    );
  }
  const d = parsed.data;

  // Registrations closed (switch in lib/registration_status.ts). Premium registrations stay open
  // as long as Premium sales are open and slots are left.
  let premiumPricePaise = 0;
  if (d.premium) {
    const settings = await getSettings();
    if (!settings.is_open || (await realSlotsLeft(settings.total_slots)) <= 0) {
      return Response.json(
        { error: "Sorry, all Premium slots are taken. If a payment isn't completed, a slot may free up within 15 minutes." },
        { status: 409 }
      );
    }
    premiumPricePaise = settings.base_price_paise;
  } else if (REGISTRATIONS_CLOSED) {
    return Response.json({ error: "Registrations for the Bikaner Marathon 2026 are now closed." }, { status: 403 });
  }

  // Check 2: category must exist and be open (Premium registrations may use closed categories).
  // Price comes from the database.
  const found = await sql`
    select id, name, price_paise, min_age, max_age, tshirt_sizes, is_open
    from categories
    where id = ${d.categoryId}
  `;
  const category = found[0];
  if (!category || (!category.is_open && !d.premium)) {
    return Response.json(
      { error: "Registration for this category is not open." },
      { status: 400 }
    );
  }

  // Check 3: age on race day must fit the category
  const age = ageOn(d.dateOfBirth, EVENT_DATE);
  if (age < MIN_AGE || age > 100) {
    return Response.json({ error: "Please check the date of birth.", field: "dateOfBirth" }, { status: 400 });
  }
  if (age < category.min_age) {
    return Response.json(
      { error: `The minimum age for this category is ${category.min_age}.`, field: "dateOfBirth" },
      { status: 400 }
    );
  }
  if (category.max_age !== null && age > category.max_age) {
    return Response.json(
      {
        error: `This category is for participants aged ${category.max_age} or under.`,
        field: "dateOfBirth",
      },
      { status: 400 }
    );
  }

  // The T-shirt size must be one of the sizes listed for this category
  if (!category.tshirt_sizes.includes(d.tshirtSize)) {
    return Response.json(
      { error: "Please choose a T-shirt size from the list.", field: "tshirtSize" },
      { status: 400 }
    );
  }

  // Check 4: who do we contact?
  // Under 18 on race day: the runner's own phone/email are NOT used. The
  // parent/guardian's name, phone and email are required, and the
  // confirmation WhatsApp and email go to the guardian.
  // 18 or older: the runner's own phone and email are required.
  const isMinor = age < 18;
  let guardianName: string | null = null;
  let guardianPhone: string | null = null;
  let guardianEmail: string | null = null;
  let emergencyName: string | null = null;
  let emergencyPhone: string | null = null;
  let contactPhone: string;
  let contactEmail: string;

  if (isMinor) {
    const gPhone = cleanPhone(d.guardianPhone);
    const gNameErr = nameProblem(d.guardianName, "parent or guardian's name");
    if (gNameErr) {
      return Response.json({ error: gNameErr, field: "guardianName" }, { status: 400 });
    }
    if (!isValidPhone(gPhone)) {
      return Response.json(
        {
          error: "Please enter a valid 10-digit mobile number for the parent or guardian.",
          field: "guardianPhone",
        },
        { status: 400 }
      );
    }
    const gEmailErr = emailProblem(d.guardianEmail, " for the parent or guardian");
    if (gEmailErr) {
      return Response.json({ error: gEmailErr, field: "guardianEmail" }, { status: 400 });
    }
    guardianName = d.guardianName;
    guardianPhone = gPhone;
    guardianEmail = d.guardianEmail;
    contactPhone = gPhone;
    contactEmail = d.guardianEmail;
  } else {
    const ownPhone = cleanPhone(d.phone);
    if (!isValidPhone(ownPhone)) {
      return Response.json(
        { error: "Please enter a valid 10-digit mobile number.", field: "phone" },
        { status: 400 }
      );
    }
    const emailErr = emailProblem(d.email, "");
    if (emailErr) {
      return Response.json({ error: emailErr, field: "email" }, { status: 400 });
    }
    contactPhone = ownPhone;
    contactEmail = d.email;
  }

  // Emergency contact: required for every runner, any age
  {
    const ePhone = cleanPhone(d.emergencyPhone);
    const eNameErr = nameProblem(d.emergencyName, "emergency contact's name");
    if (eNameErr) {
      return Response.json({ error: eNameErr, field: "emergencyName" }, { status: 400 });
    }
    if (!isValidPhone(ePhone)) {
      return Response.json(
        {
          error:
            "Please enter a valid 10-digit mobile number for the emergency contact (it must start with 6, 7, 8 or 9).",
          field: "emergencyPhone",
        },
        { status: 400 }
      );
    }
    if (!isMinor && ePhone === contactPhone) {
      return Response.json(
        {
          error: "The emergency contact number must be different from your own number.",
          field: "emergencyPhone",
        },
        { status: 400 }
      );
    }
    emergencyName = d.emergencyName;
    emergencyPhone = ePhone;
  }

  // Premium registration: someone already registered (any race) should upgrade instead
  if (d.premium) {
    const existing = await sql`
      select 1 from registrations
      where lower(trim(full_name)) = lower(trim(${d.fullName}))
        and date_of_birth = ${d.dateOfBirth}::date
        and status in ('paid', 'confirmed_free')
      limit 1
    `;
    if (existing.length > 0) {
      return Response.json(
        {
          error:
            "This runner is already registered. Use \"Already registered? Upgrade\" above with the registration ID to add Premium.",
          field: "fullName",
        },
        { status: 409 }
      );
    }
  }

  // Check 4b: referral or discount code. The price is always worked out here, never taken from the form.
  let referralCode: string | null = null;
  let discountCode: string | null = null;
  let pricePaise = d.premium ? premiumPricePaise : Number(category.price_paise);
  if (d.referralCode && !d.premium) {
    if (REFERRAL_PATTERN.test(d.referralCode)) {
      referralCode = d.referralCode;
    } else {
      const codes = await sql`
        select code, kind, value from discount_codes
        where code = ${d.referralCode} and is_active = true
      `;
      if (codes.length === 0) {
        return Response.json({ error: "This code isn't valid.", field: "referralCode" }, { status: 400 });
      }
      if (is2K(String(category.name))) {
        return Response.json(
          { error: "Discount codes don't apply to the 2K Fun Run. Remove the code to continue.", field: "referralCode" },
          { status: 400 }
        );
      }
      discountCode = codes[0].code as string;
      pricePaise = discountedPrice(pricePaise, { kind: codes[0].kind as DiscountKind, value: Number(codes[0].value) });
    }
  }
  const discountPaise = d.premium ? 0 : Number(category.price_paise) - pricePaise;

  const isPaid = pricePaise > 0;

  // Check 5: too many unfinished payment attempts from one email? (slows abuse)
  if (isPaid) {
    const recent = await sql`
      select count(*)::int as n
      from registrations
      where lower(email) = ${contactEmail}
        and status = 'pending'
        and created_at > now() - interval '1 hour'
    `;
    if (recent[0].n >= 5) {
      return Response.json(
        { error: "Too many attempts. Please try again in an hour." },
        { status: 429 }
      );
    }
  }

  // Check 6: save, but only if a slot is free. Slots held by payments that
  // started in the last 15 minutes count as taken. The database also refuses
  // the same person twice (one_confirmed_per_person rule).
  const startStatus = isPaid ? "pending" : "confirmed_free";
  let registrationId = "";
  try {
    const rows = await sql`
      insert into registrations (
        category_id, full_name, date_of_birth, gender, phone, email, city, state,
        tshirt_size, emergency_name, emergency_phone, blood_group,
        guardian_name, guardian_phone, guardian_email, consent_terms, consent_messages,
        consent_updates, amount_paise, status, referral_code, discount_code, discount_paise,
        premium_purchase
      )
      select
        ${d.categoryId}, ${d.fullName}, ${d.dateOfBirth}::date, ${d.gender},
        ${contactPhone}, ${contactEmail}, ${d.city}, ${d.state}, ${d.tshirtSize},
        ${emergencyName}::text, ${emergencyPhone}::text,
        ${d.bloodGroup}::text,
        ${guardianName}::text, ${guardianPhone}::text, ${guardianEmail}::text,
        ${d.consentTerms}::boolean,
        -- Confirmations are part of registering, so they are always sent.
        -- The marketing opt-in was removed from the form, so it is always false.
        true, false,
        ${pricePaise}::integer, ${startStatus}::text, ${referralCode}::text,
        ${discountCode}::text, ${discountPaise}::integer,
        ${d.premium}::boolean
      where ${d.premium}::boolean or (
        select count(*) from registrations
        where category_id = ${d.categoryId}
          and (
            status in ('paid', 'confirmed_free')
            or (status = 'pending' and created_at > now() - interval '15 minutes')
          )
      ) < coalesce(
        (select slot_limit from categories where id = ${d.categoryId}),
        2147483647
      )
      returning id
    `;

    if (rows.length === 0) {
      return Response.json(
        { error: "Sorry, this category is full." },
        { status: 409 }
      );
    }
    registrationId = rows[0].id as string;
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      return Response.json(
        { error: "This person is already registered for this category." },
        { status: 409 }
      );
    }
    console.error("Registration insert failed", code);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }

  // Free category: confirmed straight away
  if (!isPaid) {
    after(() => sendNotifications(registrationId));
    return Response.json({
      ok: true,
      registrationCode: registrationCode(registrationId),
    });
  }

  // Paid category: create the payment order at Razorpay
  try {
    const order = await createOrder({
      amountPaise: pricePaise,
      receipt: registrationId,
      notes: {
        registration_id: registrationId,
        category: d.categoryId,
        discount_code: discountCode ?? "",
        kind: d.premium ? "premium_registration" : "registration",
      },
    });
    await sql`
      update registrations set razorpay_order_id = ${order.id}
      where id = ${registrationId}
    `;
    return Response.json({
      ok: true,
      requiresPayment: true,
      order: {
        orderId: order.id,
        amount: pricePaise,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (err) {
    console.error("Could not create Razorpay order", err);
    await sql`
      update registrations set status = 'failed' where id = ${registrationId}
    `;
    return Response.json(
      { error: "Could not start the payment. Please try again." },
      { status: 502 }
    );
  }
}