"use client";

import { useState } from "react";
import { cleanPhone, isValidPhone } from "../lib/phone";

type Found = { firstName: string; category: string; basePaise: number; creditPaise: number; amountPaise: number };
type Order = { orderId: string; amount: number; keyId: string };
type RazorpaySuccess = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayWindow = new (options: Record<string, unknown>) => { open: () => void };

const inputClass = "w-full rounded-lg border border-black/20 bg-white px-3 py-2 text-black";
const labelClass = "block text-sm font-semibold mb-1";
const rs = (paise: number) => "₹" + (paise / 100).toLocaleString("en-IN");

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

// Premium Add-on purchase: find the existing registration, show the price breakdown, pay.
export default function PremiumForm({ open }: { open: boolean }) {
  const [regId, setRegId] = useState("");
  const [phone, setPhone] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [status, setStatus] = useState<"idle" | "checking" | "paying" | "verifying" | "done" | "issue">("idle");
  const [error, setError] = useState("");
  const [premiumCode, setPremiumCode] = useState("");

  // Editing either field means the breakdown has to be checked again
  function edit(setter: (v: string) => void, v: string) {
    setter(v);
    setFound(null);
    setError("");
  }

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^(BM-?)?[0-9A-F]{8}$/i.test(regId.trim())) {
      setError("Please enter your Registration ID as shown in your confirmation, e.g. BM-1A2B3C4D.");
      return;
    }
    if (!isValidPhone(cleanPhone(phone))) {
      setError("Please enter the 10-digit mobile number you registered with.");
      return;
    }
    setStatus("checking");
    try {
      const res = await fetch("/api/premium/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationId: regId, phone }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else setFound(data);
    } catch {
      setError("Could not connect. Please check your internet and try again.");
    }
    setStatus("idle");
  }

  async function waitForConfirmation(orderId: string): Promise<string | null> {
    for (let i = 0; i < 15; i++) {
      try {
        const res = await fetch(`/api/premium/status?orderId=${encodeURIComponent(orderId)}`, { cache: "no-store" });
        const data = await res.json();
        if (data.status === "paid" && data.premiumCode) return data.premiumCode;
      } catch {
        // try again
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
    return null;
  }

  async function confirm(r: RazorpaySuccess) {
    setStatus("verifying");
    try {
      const res = await fetch("/api/premium/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.premiumCode) {
        setPremiumCode(data.premiumCode);
        setStatus("done");
        return;
      }
    } catch {
      // fall through to checking with the server
    }
    const code = await waitForConfirmation(r.razorpay_order_id);
    if (code) {
      setPremiumCode(code);
      setStatus("done");
      return;
    }
    setError("We could not confirm your payment yet. Please do not pay again. If money was deducted, it will be confirmed automatically and you will get an email, or contact the organisers.");
    setStatus("issue");
  }

  async function pay() {
    setError("");
    setStatus("paying");
    try {
      const res = await fetch("/api/premium/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationId: regId, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setStatus("idle");
        return;
      }
      const o: Order = data.order;
      const Razorpay = await loadRazorpay();
      if (!Razorpay) {
        setError("Could not open the payment window. Please check your connection and try again.");
        setStatus("idle");
        return;
      }
      new Razorpay({
        key: o.keyId,
        amount: o.amount,
        currency: "INR",
        name: "Bikaner Marathon",
        description: "Premium Add-on",
        order_id: o.orderId,
        prefill: { contact: cleanPhone(phone) },
        theme: { color: "#bb5b37" },
        handler: (r: RazorpaySuccess) => confirm(r),
        modal: { ondismiss: () => setStatus("idle") },
      }).open();
    } catch {
      setError("Could not connect. Please check your internet and try again.");
      setStatus("idle");
    }
  }

  if (status === "done") {
    return (
      <div className="rounded-2xl border-2 border-[#e8a33d] bg-[#fff8ea] p-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-[#8f3f22]">★ Premium confirmed ★</p>
        <p className="mt-2 text-2xl font-extrabold">{premiumCode}</p>
        <p className="mt-2 text-sm text-black/70">
          Welcome to the Premium circle{found ? `, ${found.firstName}` : ""}! A confirmation email is on its way.
          Please keep your Premium ID for the dedicated counter at the Bib Expo.
        </p>
      </div>
    );
  }

  if (!open) {
    return (
      <p className="rounded-lg bg-black/5 p-4 text-center font-semibold">
        Premium sales are now closed. Thank you for the amazing response!
      </p>
    );
  }

  return (
    <form onSubmit={lookup} className="space-y-4" noValidate>
      <div>
        <label className={labelClass} htmlFor="pmRegId">Registration ID</label>
        <input id="pmRegId" className={inputClass} placeholder="BM-XXXXXXXX" autoComplete="off" autoCapitalize="characters"
          maxLength={12} value={regId} onChange={(e) => edit(setRegId, e.target.value.toUpperCase().replace(/\s/g, ""))} />
        <p className="mt-1 text-xs text-black/60">It&apos;s in your registration confirmation email and WhatsApp message.</p>
      </div>
      <div>
        <label className={labelClass} htmlFor="pmPhone">Mobile number used for registration</label>
        <input id="pmPhone" className={inputClass} inputMode="numeric" autoComplete="tel" maxLength={15}
          value={phone} onChange={(e) => edit(setPhone, e.target.value)} />
        <p className="mt-1 text-xs text-black/60">For runners under 18, this is the parent or guardian&apos;s number.</p>
      </div>

      {!found && (
        <button type="submit" disabled={status === "checking"}
          className="w-full rounded-full bg-[#8f3f22] px-6 py-3 font-semibold text-white disabled:opacity-60">
          {status === "checking" ? "Checking..." : "Find my registration"}
        </button>
      )}

      {found && (
        <div className="rounded-2xl border border-[#efd9b0] bg-[#fffaf1] p-4">
          <p className="text-sm">
            ✓ Registration found: <strong>{found.firstName}</strong>, {found.category}
          </p>
          <table className="mt-3 w-full text-sm">
            <tbody>
              <tr><td className="py-1">Premium Add-on</td><td className="py-1 text-right">{rs(found.basePaise)}</td></tr>
              <tr className="text-green-700">
                <td className="py-1">Discount</td>
                <td className="py-1 text-right">− {rs(found.creditPaise)}</td>
              </tr>
              <tr className="border-t border-black/15 text-base font-extrabold">
                <td className="pt-2">Total to pay</td><td className="pt-2 text-right">{rs(found.amountPaise)}</td>
              </tr>
            </tbody>
          </table>
          <button type="button" onClick={pay} disabled={status === "paying" || status === "verifying"}
            className="mt-4 w-full rounded-full bg-[#e8a33d] px-6 py-3 font-bold text-[#3a2208] disabled:opacity-60">
            {status === "paying" ? "Please wait..." : status === "verifying" ? "Confirming payment..." : `Pay ${rs(found.amountPaise)}`}
          </button>
        </div>
      )}

      {error && <p className="rounded-lg bg-red-100 p-3 text-sm text-red-900">{error}</p>}
    </form>
  );
}
