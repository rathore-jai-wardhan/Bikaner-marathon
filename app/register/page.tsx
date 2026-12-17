import { sql } from "../../lib/db";
import RegisterForm from "../../components/register_form";
import RegistrationsClosed from "../../components/registrations_closed";
import { REGISTRATIONS_CLOSED } from "../../lib/registration_status";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; ref?: string }>;
}) {
  // Registrations closed: show the thank-you page (switch in lib/registration_status.ts)
  if (REGISTRATIONS_CLOSED) return <RegistrationsClosed />;

  const { category, ref } = await searchParams;
  // An ambassador can share a link like /register?ref=AMB-JAI3210 that fills in their code
  const initialReferralCode = (ref ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 30);

  const categories = (await sql`
    select id, name, price_paise, max_age, tshirt_sizes
    from categories
    where is_open = true
    order by price_paise
  `) as {
    id: string;
    name: string;
    price_paise: number;
    max_age: number | null;
    tshirt_sizes: string[];
  }[];

  if (categories.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <h1 className="text-3xl font-bold mb-6">Register</h1>
        <p>Registrations are closed. Thank you for your support!</p>
      </main>
    );
  }

  const initialCategoryId = categories.some((c) => c.id === category)
    ? (category as string)
    : categories[0].id;

  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-3xl font-bold mb-6">Register</h1>
      <RegisterForm
        categories={categories}
        initialCategoryId={initialCategoryId}
        initialReferralCode={initialReferralCode}
      />
    </main>
  );
}