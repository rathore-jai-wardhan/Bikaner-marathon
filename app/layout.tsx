import type { Metadata } from "next";
import { Poppins, Inter } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import SiteHeader from "@/components/site_header";
import Footer from "@/components/footer";
import ClosingCountdown from "@/components/closing_countdown";

const poppins = Poppins({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bikaji Bikaner Marathon",
  description: "Bikaji Bikaner Marathon — races, routes, and registration.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${inter.variable}`}>
      <body>
        {/* countdown strip + header stay together at the top while scrolling */}
        <div className="bm-topbar">
          <ClosingCountdown />
          <SiteHeader />
        </div>
        {children}
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}