import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { DataProvider } from "@/components/DataProvider";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import "./globals.css";

const sans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-sans",
});

const serif = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "Price Ledger — Pakistan crop and food prices",
  description:
    "Weekly Pakistan Bureau of Statistics Sensitive Price Indicator prices by city and commodity, with spike flags and a held-out forecast check.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <DataProvider>
          <SiteHeader />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
          <SiteFooter />
        </DataProvider>
      </body>
    </html>
  );
}
