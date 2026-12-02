import type { Metadata } from "next";
import { Geist_Mono, Nunito } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const sans = Nunito({ variable: "--font-nunito", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Claim: put up or shut up",
  description: "Turn a confident take into an on-chain claim. Back it, or wear 'wouldn't back it' forever.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col overflow-x-hidden font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
