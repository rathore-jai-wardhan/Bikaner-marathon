"use client";

import { useEffect, useState } from "react";
import { STATES } from "../lib/state";
import { citiesForState, OTHER_CITY_VALUE } from "../lib/cities";
import { cleanPhone, isValidPhone } from "../lib/phone";
import { BLOOD_GROUPS, cityProblem, emailProblem, isBloodGroup, MIN_AGE, nameProblem } from "../lib/validate";
import { DISCOUNT_PATTERN, REFERRAL_PATTERN, discountedPrice, is2K, type DiscountKind } from "../lib/discounts";

// Fields in the order they appear on the form, so we scroll to the first wrong one
const FIELD_ORDER = [
  "fullName", "dateOfBirth", "state", "city", "tshirtSize",
  "phone", "email", "guardianName", "guardianPhone", "guardianEmail",
  "emergencyName", "emergencyPhone", "bloodGroup", "referralCode", "consentTerms",
];


type Category = {
  id: string;
  name: string;
  price_paise: number;
  max_age: number | null;
  tshirt_sizes: string[];
};

type Order = { orderId: string; amount: number; keyId: string };

type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayWindow = new (options: Record<string, unknown>) => { open: () => void };

const EVENT_DATE = "2026-12-27";

const inputClass =
  "w-full rounded-lg border border-black/20 bg-white px-3 py-2 text-black";
const labelClass = "block text-sm font-semibold mb-1";
const hintClass = "mt-1 text-xs text-black/60";

function ageOnRaceDay(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [by, bm, bd] = dob.split("-").map(Number);
  const [ey, em, ed] = EVENT_DATE.split("-").map(Number);
  let age = ey - by;
  if (em < bm || (em === bm && ed < bd)) age--;
  return age;
}

// Loads Razorpay's payment popup the first time it is needed
function loadRazorpay(): Promise<RazorpayWindow | null> {
  return new Promise((resolve) => {
    const w = window as unknown as { Razorpay?: RazorpayWindow };
    if (w.Razorpay) return resolve(w.Razorpay);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(w.Razorpay ?? null);
    script.onerror = () => resolve(null);
    document.body.appendChild(script);
  });
}

export default function RegisterForm({
  categories,
  initialCategoryId,
  initialReferralCode = "",
  premium = false,
}: {
  categories: Category[];
  initialCategoryId: string;
  initialReferralCode?: string;
  // Premium registration (on the /premium page): flat Premium price for every race, no code field.
  // The categories passed in already carry the Premium price; the server works it out again.
  premium?: boolean;
}) {
  const firstCategory =
    categories.find((c) => c.id === initialCategoryId) ?? categories[0];

  const [form, setForm] = useState({
    categoryId: firstCategory.id,
    fullName: "",
    dateOfBirth: "",
    gender: "male",
    phone: "",
    email: "",
    city: "",
    state: "Rajasthan",
    tshirtSize: firstCategory.tshirt_sizes[0] ?? "",
    emergencyName: "",
    emergencyPhone: "",
    bloodGroup: "",
    guardianName: "",
    guardianPhone: "",
    guardianEmail: "",
    referralCode: initialReferralCode,
    consentTerms: false,
  });
  const [status, setStatus] = useState<
    "idle" | "sending" | "awaiting_payment" | "verifying" | "payment_issue" | "done" | "error"
  >("idle");
  const [message, setMessage] = useState("");
  // What the code field holds: nothing, an ambassador referral code, a discount code, or an unknown code
  type CodeInfo =
    | { type: "none" | "checking" | "referral" | "invalid" }
    | { type: "discount"; label: string; kind: DiscountKind; value: number };
  const [codeInfo, setCodeInfo] = useState<CodeInfo>({ type: "none" });
  const [order, setOrder] = useState<Order | null>(null);
  const [code, setCode] = useState("");
  // One message per wrongly filled field, e.g. { phone: "Please enter..." }
  const [errors, setErrors] = useState<Record<string, string>>({});
  // true when the runner chose "Other" in the city list and types their own town
  const [cityOther, setCityOther] = useState(false);

  function set(name: string, value: string | boolean) {
    setForm((f) => ({ ...f, [name]: value }));
    // Clear that field's error as soon as the person fixes it
    setErrors((errs) => {
      if (!errs[name]) return errs;
      const next = { ...errs };
      delete next[name];
      return next;
    });
  }

  // Scrolls to the first wrong field (top of the form downwards) and focuses it
  function goToFirstError(errs: Record<string, string>) {
    const first = FIELD_ORDER.find((f) => errs[f]) ?? Object.keys(errs)[0];
    if (!first) return;
    setTimeout(() => {
      const el = document.getElementById(first);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      (el as HTMLElement | null)?.focus({ preventScroll: true });
    }, 50);
  }

  // Picking a state clears the city, because the city list depends on the state
  function changeState(value: string) {
    setCityOther(false);
    setForm((f) => ({ ...f, state: value, city: "" }));
  }

  function changeCitySelect(value: string) {
    if (value === OTHER_CITY_VALUE) {
      setCityOther(true);
      set("city", "");
    } else {
      setCityOther(false);
      set("city", value);
    }
  }

  const selected = categories.find((c) => c.id === form.categoryId) ?? firstCategory;
  const sizes = selected.tshirt_sizes;
  const age = ageOnRaceDay(form.dateOfBirth);
  // Phone and email stay locked until a real date of birth is entered
  const hasDob = age !== null && age >= 0 && age <= 100;
  // Under 18 on race day: the guardian's phone and email are used instead
  const isMinor = hasDob && age < 18;
  // Price shown to the runner. The server works it out again on submit, so this is only a preview.
  const discountFor2K = codeInfo.type === "discount" && is2K(selected.name);
  const pricePaise =
    codeInfo.type === "discount" && !discountFor2K
      ? discountedPrice(selected.price_paise, codeInfo)
      : selected.price_paise;
  const isPaid = pricePaise > 0;

  // Look the code up a moment after the person stops typing
  useEffect(() => {
    const code = form.referralCode.trim().toUpperCase();
    if (!code) { setCodeInfo({ type: "none" }); return; }
    if (REFERRAL_PATTERN.test(code)) { setCodeInfo({ type: "referral" }); return; }
    if (!DISCOUNT_PATTERN.test(code)) { setCodeInfo({ type: "invalid" }); return; }
    setCodeInfo({ type: "checking" });
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/register/code?code=${encodeURIComponent(code)}`);
        const data = await res.json();
        if (cancelled) return;
        if (data.type === "discount") {
          setCodeInfo({ type: "discount", label: data.label, kind: data.kind, value: Number(data.value) });
        } else setCodeInfo({ type: data.type === "referral" ? "referral" : "invalid" });
      } catch {
        if (!cancelled) setCodeInfo({ type: "invalid" });
      }
    }, 400);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [form.referralCode]);

  // Once the code checks out (or the field is emptied), drop any old error under the field,
  // e.g. "Checking the code…" left over from clicking Continue during the lookup.
  useEffect(() => {
    const ok =
      codeInfo.type === "none" ||
      codeInfo.type === "referral" ||
      (codeInfo.type === "discount" && !discountFor2K);
    if (!ok) return;
    setErrors((errs) => {
      if (!errs.referralCode) return errs;
      const next = { ...errs };
      delete next.referralCode;
      return next;
    });
  }, [codeInfo, discountFor2K]);

  // Once the code is confirmed, remove any old error shown under the field
  // (e.g. "Checking the code..." from pressing the button while it was still being checked)
  useEffect(() => {
    if (codeInfo.type !== "discount" && codeInfo.type !== "referral") return;
    if (discountFor2K) return;
    setErrors((errs) => {
      if (!errs.referralCode) return errs;
      const next = { ...errs };
      delete next.referralCode;
      return next;
    });
  }, [codeInfo, discountFor2K]);

  // City list for the chosen state. States with no list just get a text box.
  const cityOptions = citiesForState(form.state);
  const showCityInput = cityOther || cityOptions.length === 0;
  const citySelectValue = cityOther
    ? OTHER_CITY_VALUE
    : cityOptions.includes(form.city)
      ? form.city
      : "";

  // Highlights the field the server complained about and shows the message under it
  const inputFor = (name: string) =>
    errors[name] ? `${inputClass} ring-2 ring-red-500` : inputClass;
  const fieldError = (name: string) =>
    errors[name] ? <p className="mt-1 text-sm text-red-700">{errors[name]}</p> : null;

  // Checks every field at once (same rules as the server) so all mistakes show together
  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    const fullNameErr = nameProblem(form.fullName, "runner's name");
    if (fullNameErr) errs.fullName = fullNameErr;
    if (!hasDob) errs.dateOfBirth = "Please enter a valid date of birth.";
    else if (age !== null && age < MIN_AGE)
      errs.dateOfBirth = "Please check the date of birth: it looks like today's date or the race date.";
    const cityErr = cityProblem(form.city);
    if (cityErr) errs.city = cityErr;
    if (!sizes.includes(form.tshirtSize)) errs.tshirtSize = "Please choose a T-shirt size.";

    if (hasDob && !isMinor) {
      if (!isValidPhone(cleanPhone(form.phone)))
        errs.phone = "Please enter a valid 10-digit mobile number.";
      const emailErr = emailProblem(form.email, "");
      if (emailErr) errs.email = emailErr;
    }
    if (isMinor) {
      const gNameErr = nameProblem(form.guardianName, "parent or guardian's name");
      if (gNameErr) errs.guardianName = gNameErr;
      if (!isValidPhone(cleanPhone(form.guardianPhone)))
        errs.guardianPhone = "Please enter a valid 10-digit mobile number for the parent or guardian.";
      const gEmailErr = emailProblem(form.guardianEmail, " for the parent or guardian");
      if (gEmailErr) errs.guardianEmail = gEmailErr;
    }

    const eNameErr = nameProblem(form.emergencyName, "emergency contact's name");
    if (eNameErr) errs.emergencyName = eNameErr;
    const ePhone = cleanPhone(form.emergencyPhone);
    if (!isValidPhone(ePhone))
      errs.emergencyPhone = "Please enter a valid 10-digit mobile number for the emergency contact.";
    else if (hasDob && !isMinor && ePhone === cleanPhone(form.phone))
      errs.emergencyPhone = "The emergency contact number must be different from your own number.";

    if (!isBloodGroup(form.bloodGroup)) errs.bloodGroup = "Please select the blood group.";
    if (form.referralCode.trim()) {
      if (codeInfo.type === "checking") errs.referralCode = "Checking the code, please try again in a moment.";
      else if (codeInfo.type === "invalid" || codeInfo.type === "none") errs.referralCode = "Enter a valid code";
      else if (discountFor2K) errs.referralCode = "Discount codes don't apply to the 2K Fun Run. Remove the code to continue.";
    }

    if (!form.consentTerms)
      errs.consentTerms = "Please accept the Terms, Privacy and Refund policies to continue.";
    return errs;
  }

  // Asks the server whether this order has been confirmed (for example by
  // Razorpay's webhook). Tries for about 45 seconds before giving up.
  async function waitForConfirmation(orderId: string): Promise<string | null> {
    for (let i = 0; i < 15; i++) {
      try {
        const res = await fetch(`/api/register/status?orderId=${encodeURIComponent(orderId)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data.status === "paid" && data.registrationCode) return data.registrationCode;
        }
      } catch {
        // Network hiccup (e.g. the phone just came back from the UPI app): try again
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
    return null;
  }

  async function confirmPayment(r: RazorpaySuccess) {
    setStatus("verifying");
    let problem = "";
    try {
      const res = await fetch("/api/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: r.razorpay_order_id,
          paymentId: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.registrationCode) {
        setCode(data.registrationCode);
        setStatus("done");
        return;
      }
      // Same person already registered: a real problem, show it as it is
      if (res.status === 409) {
        setMessage(data.error ?? "This person is already registered for this category.");
        setStatus("payment_issue");
        return;
      }
      problem = data.error ?? "";
    } catch {
      // The request itself failed (very common on phones right after the UPI app)
    }

    // The payment may still have gone through: Razorpay also tells our server
    // directly. Check with the server for a little while before showing a problem.
    const confirmedCode = await waitForConfirmation(r.razorpay_order_id);
    if (confirmedCode) {
      setCode(confirmedCode);
      setStatus("done");
      return;
    }

    setMessage(
      problem ||
        "We could not confirm your payment yet. Please do not pay again. If money was deducted, your registration will be confirmed automatically and you will receive a confirmation email, or contact the organisers."
    );
    setStatus("payment_issue");
  }

  async function openCheckout(o: Order) {
    setMessage("");
    const Razorpay = await loadRazorpay();
    if (!Razorpay) {
      setMessage("Could not open the payment window. Please check your connection and try again.");
      setStatus("awaiting_payment");
      return;
    }
    const popup = new Razorpay({
      key: o.keyId,
      amount: o.amount,
      currency: "INR",
      name: "Bikaner Marathon",
      description: `${selected.name} registration`,
      order_id: o.orderId,
      prefill: {
        name: isMinor ? form.guardianName : form.fullName,
        email: isMinor ? form.guardianEmail : form.email,
        contact: isMinor ? form.guardianPhone : form.phone,
      },
      theme: { color: "#f97316" },
      handler: (response: RazorpaySuccess) => {
        confirmPayment(response);
      },
      modal: { ondismiss: () => setStatus("awaiting_payment") },
    });
    popup.open();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setMessage("");
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setStatus("error");
      const n = Object.keys(errs).length;
      setMessage(`Please fix the ${n} highlighted field${n > 1 ? "s" : ""} above.`);
      goToFirstError(errs);
      return;
    }
    setErrors({});
    // Send only the contact details that apply to this runner's age
    const base = premium ? { ...form, referralCode: "", premium: true } : form;
    const payload = isMinor
      ? { ...base, phone: "", email: "" }
      : { ...base, guardianName: "", guardianPhone: "", guardianEmail: "" };
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        const msg = data.error ?? "Something went wrong.";
        if (data.field) {
          // The server spotted a problem in a specific field: show it there
          const serverErrs = { [data.field]: msg };
          setErrors(serverErrs);
          setMessage("Please fix the highlighted field above.");
          goToFirstError(serverErrs);
        } else {
          setMessage(msg);
        }
        return;
      }
      if (data.requiresPayment) {
        setOrder(data.order);
        setStatus("awaiting_payment");
        openCheckout(data.order);
        return;
      }
      setCode(data.registrationCode);
      setStatus("done");
    } catch {
      setStatus("error");
      setMessage("Network problem. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <div className="rounded-xl bg-green-100 p-5 text-green-900">
        <p className="font-semibold">
          {premium
            ? "You're registered as a Premium runner! See you at the start line."
            : "You're registered! See you at the start line."}
        </p>
        <p className="mt-2">Your registration ID: <strong>{code}</strong></p>
        <p className="mt-2 text-sm">
          {premium
            ? `Your registration and Premium confirmations will be sent to ${isMinor ? form.guardianEmail : form.email}.`
            : `A confirmation will be sent to ${isMinor ? form.guardianEmail : form.email}.`}
        </p>
      </div>
    );
  }

  if (status === "verifying") {
    return (
      <p className="rounded-xl bg-white p-5 text-black">
        Confirming your payment. This can take up to a minute, please don&apos;t close this page.
      </p>
    );
  }

  if (status === "payment_issue") {
    return (
      <div className="rounded-xl bg-yellow-100 p-5 text-yellow-900">
        <p>{message}</p>
      </div>
    );
  }

  if (status === "awaiting_payment" && order) {
    return (
      <div className="space-y-4 rounded-2xl bg-white p-6 text-black">
        <p>
          Your spot is held for 15 minutes. Complete the payment to confirm your
          registration.
        </p>
        {message && <p className="rounded-lg bg-red-100 p-3 text-sm text-red-900">{message}</p>}
        <button
          type="button"
          onClick={() => openCheckout(order)}
          className="w-full rounded-full bg-orange-500 px-6 py-3 font-semibold text-white"
        >
          Pay ₹{order.amount / 100}
        </button>
        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setOrder(null);
            setMessage("");
          }}
          className="w-full text-sm underline"
        >
          Start over
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 text-black">
      <div>
        <label className={labelClass}>Race category</label>
        <select
          className={inputClass}
          value={form.categoryId}
          onChange={(e) => {
            const chosen = categories.find((c) => c.id === e.target.value);
            setForm((f) => ({
              ...f,
              categoryId: e.target.value,
              tshirtSize: chosen?.tshirt_sizes.includes(f.tshirtSize)
                ? f.tshirtSize
                : (chosen?.tshirt_sizes[0] ?? ""),
            }));
          }}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.price_paise === 0 ? "Free" : `₹${c.price_paise / 100}`})
            </option>
          ))}
        </select>
        {!premium && /^\s*2K\b/i.test(selected.name) && (
          <p className="mt-1 text-sm text-red-700">
            *Only a T-shirt is provided for the 2K run. No medal, no refreshments, no breakfast, no BIB and no prize.
          </p>
        )}
      </div>

      <div>
        <label className={labelClass}>Runner&apos;s full name</label>
        <input id="fullName" maxLength={100} autoComplete="off" className={inputFor("fullName")} value={form.fullName}
          onChange={(e) => set("fullName", e.target.value)} />
        {fieldError("fullName")}
      </div>

      <div>
        <label className={labelClass}>Runner&apos;s date of birth</label>
        <input type="date" id="dateOfBirth" className={inputFor("dateOfBirth")} value={form.dateOfBirth}
          max={EVENT_DATE}
          onChange={(e) => set("dateOfBirth", e.target.value)} />
        {fieldError("dateOfBirth")}
        {isMinor && (
          <p className={hintClass}>
            The runner will be under 18 on race day, so a parent or guardian&apos;s
            details are needed below.
          </p>
        )}
      </div>

      <div>
        <label className={labelClass}>Gender</label>
        <select className={inputClass} value={form.gender}
          onChange={(e) => set("gender", e.target.value)}>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div>
        <label className={labelClass}>State</label>
        <select id="state" className={inputFor("state")} value={form.state}
          onChange={(e) => changeState(e.target.value)}>
          {STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {fieldError("state")}
      </div>

      <div>
        <label className={labelClass}>City</label>
        {cityOptions.length > 0 && (
          <select
            id={showCityInput ? "citySelect" : "city"}
            className={showCityInput ? inputClass : inputFor("city")}
            value={citySelectValue}
            onChange={(e) => changeCitySelect(e.target.value)}
          >
            <option value="">Select your city</option>
            {cityOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
            <option value={OTHER_CITY_VALUE}>Other (type your city)</option>
          </select>
        )}
        {showCityInput && (
          <input
            id="city"
            autoComplete="off"
            placeholder="Type your city or town"
            className={`${inputFor("city")} ${cityOptions.length > 0 ? "mt-2" : ""}`}
            value={form.city}
            onChange={(e) => set("city", e.target.value)}
          />
        )}
        {fieldError("city")}
      </div>

      <div>
        <label className={labelClass}>T-shirt size</label>
        <select id="tshirtSize" className={inputFor("tshirtSize")} value={form.tshirtSize}
          onChange={(e) => set("tshirtSize", e.target.value)}>
          {sizes.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {fieldError("tshirtSize")}
      </div>

      {/* Contact details: locked until DOB is entered; guardian's if under 18 */}
      {!isMinor && (
        <>
          <div>
            <label className={labelClass}>Mobile number (WhatsApp)</label>
            <input type="tel" inputMode="tel" maxLength={16} id="phone" className={inputFor("phone")} value={form.phone}
              disabled={!hasDob}
              placeholder={hasDob ? "" : "Enter date of birth first"}
              onChange={(e) => set("phone", e.target.value)} />
            {fieldError("phone")}
            <p className={hintClass}>Your registration confirmation will be sent here.</p>
          </div>

          <div>
            <label className={labelClass}>Email</label>
            <input type="email" maxLength={200} id="email" className={inputFor("email")} value={form.email}
              disabled={!hasDob}
              placeholder={hasDob ? "" : "Enter date of birth first"}
              onChange={(e) => set("email", e.target.value)} />
            {fieldError("email")}
          </div>
        </>
      )}

      {isMinor && (
        <fieldset className="space-y-3 rounded-lg border border-black/20 p-3">
          <legend className="px-1 text-sm font-semibold">
            Parent or guardian (required because the runner is under 18)
          </legend>
          <div>
            <label className={labelClass}>Parent or guardian&apos;s full name</label>
            <input id="guardianName" maxLength={100} autoComplete="off" className={inputFor("guardianName")} value={form.guardianName}
              onChange={(e) => set("guardianName", e.target.value)} />
            {fieldError("guardianName")}
          </div>
          <div>
            <label className={labelClass}>Parent or guardian&apos;s mobile number (WhatsApp)</label>
            <input type="tel" inputMode="tel" maxLength={16} id="guardianPhone" className={inputFor("guardianPhone")} value={form.guardianPhone}
              onChange={(e) => set("guardianPhone", e.target.value)} />
            {fieldError("guardianPhone")}
          </div>
          <div>
            <label className={labelClass}>Parent or guardian&apos;s email</label>
            <input type="email" maxLength={200} id="guardianEmail" className={inputFor("guardianEmail")} value={form.guardianEmail}
              onChange={(e) => set("guardianEmail", e.target.value)} />
            {fieldError("guardianEmail")}
          </div>
          <p className={hintClass}>
            The registration confirmation will be sent to this WhatsApp number and email.
          </p>
        </fieldset>
      )}

      <div>
        <label className={labelClass}>Emergency contact name</label>
        <input id="emergencyName" maxLength={100} autoComplete="off" className={inputFor("emergencyName")} value={form.emergencyName}
          onChange={(e) => set("emergencyName", e.target.value)} />
        {fieldError("emergencyName")}
      </div>

      <div>
        <label className={labelClass}>Emergency contact mobile</label>
        <input type="tel" inputMode="tel" maxLength={16} id="emergencyPhone" className={inputFor("emergencyPhone")} value={form.emergencyPhone}
          onChange={(e) => set("emergencyPhone", e.target.value)} />
        {fieldError("emergencyPhone")}
      </div>

      <div>
        <label className={labelClass}>Blood group</label>
        <select id="bloodGroup" className={inputFor("bloodGroup")} value={form.bloodGroup}
          onChange={(e) => set("bloodGroup", e.target.value)}>
          <option value="" disabled>Select blood group</option>
          {BLOOD_GROUPS.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
        {fieldError("bloodGroup")}
      </div>

      {!premium && (
      <div>
        <label className={labelClass} htmlFor="referralCode">Referral code (optional)</label>
        <input id="referralCode" maxLength={30} autoComplete="off" autoCapitalize="characters"
          className={inputFor("referralCode")} value={form.referralCode}
          onChange={(e) => set("referralCode", e.target.value.toUpperCase().replace(/\s/g, ""))} />
        {codeInfo.type === "discount" && !discountFor2K && (
          <p className="mt-1 text-sm font-medium text-green-700">
            ✓ {codeInfo.label}: you pay ₹{pricePaise / 100} instead of ₹{selected.price_paise / 100}
          </p>
        )}
        {discountFor2K && (
          <p className="mt-1 text-sm text-red-700">Discount codes don&apos;t apply to the 2K Fun Run.</p>
        )}
        {fieldError("referralCode")}
      </div>
      )}

      <div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" id="consentTerms" checked={form.consentTerms}
          onChange={(e) => set("consentTerms", e.target.checked)} />
        <span>
          I agree to the{" "}
          <a href="/terms_and_conditions" target="_blank" className="underline">Terms and Conditions</a>,{" "}
          <a href="/privacy_policy" target="_blank" className="underline">Privacy Policy</a> and{" "}
          <a href="/refund_policy" target="_blank" className="underline">Refund Policy</a>, and I confirm
          the health declaration{isMinor ? " as the runner's parent or guardian" : ""}.
        </span>
      </label>
      {fieldError("consentTerms")}
      </div>

      {status === "error" && (
        <p className="rounded-lg bg-red-100 p-3 text-sm text-red-900">{message}</p>
      )}

      <button type="submit" disabled={status === "sending"}
        className="w-full rounded-full bg-orange-500 px-6 py-3 font-semibold text-white disabled:opacity-60">
        {status === "sending"
          ? "Please wait..."
          : isPaid
            ? `Continue to payment (₹${pricePaise / 100})`
            : "Register"}
      </button>
    </form>
  );
}