import type { Metadata } from "next";
import { Cormorant_Garamond, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Per Claude DESIGN.md: slab-serif display (Copernicus/Tiempos) -> closest open-source is Cormorant Garamond
// weight 500-600 with negative tracking; humanist sans body (StyreneB) -> Inter; code -> JetBrains Mono.
const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const text = Inter({ variable: "--font-text", subsets: ["latin"] });

const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Haq — claim what's yours",
  description:
    "The agent that gets you the government money you're owed. Claude reasons; a deterministic engine verifies — so it can't lie about eligibility or amounts.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
