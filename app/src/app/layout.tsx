import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import { SmoothScroll } from "@/components/motion";
import { Providers } from "./providers";
import "./globals.css";

const sans = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], display: "swap" });
const serif = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], display: "swap" });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Claim: put up or shut up",
  description: "Turn a confident take into an on-chain claim. Back it, or wear 'wouldn't back it' forever.",
  applicationName: "Claim",
  appleWebApp: { capable: true, title: "Claim", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#F6F2EA", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col overflow-x-hidden font-sans">
        <SmoothScroll />
        <PwaRegister />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
