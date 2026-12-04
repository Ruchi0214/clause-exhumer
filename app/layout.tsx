import type { Metadata } from "next";
import { Kode_Mono, Orbitron, Work_Sans } from "next/font/google";
import CRTOverlay from "@/components/CRTOverlay";
import "./globals.css";

// next/font self-hosts these at build time, so the exported site makes no
// runtime request to Google. All three are variable fonts.
const orbitron = Orbitron({
  variable: "--font-orbitron",
  subsets: ["latin"],
  display: "swap",
});

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  display: "swap",
});

const kodeMono = Kode_Mono({
  variable: "--font-kode-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CLAUSE-EXHUMER",
  description:
    "Exhume the predatory clauses buried in your contract and resurrect safe counter-redlines.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${orbitron.variable} ${workSans.variable} ${kodeMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-archival-black text-bone-white font-editorial">
        {children}
        <CRTOverlay />
      </body>
    </html>
  );
}
