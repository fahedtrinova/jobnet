import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

// Rendered for URLs outside any valid locale (e.g. /unknown.txt). No locale is known, so show both.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic"],
  weight: ["400", "600"],
});

export const metadata: Metadata = { title: "404" };

export default async function GlobalNotFound() {
  const ar = await getTranslations({ locale: "ar", namespace: "NotFound" });
  const en = await getTranslations({ locale: "en", namespace: "NotFound" });

  return (
    <html lang="ar" dir="rtl" className={`${inter.variable} ${plexArabic.variable} antialiased`}>
      <body className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center gap-10 px-4 py-16">
        <section className="flex flex-col gap-3">
          <h1 className="text-2xl font-semibold">{ar("title")}</h1>
          <p className="text-muted-foreground">{ar("description")}</p>
          <Link href="/ar" className="text-primary underline underline-offset-4">{ar("home")}</Link>
        </section>
        <section lang="en" dir="ltr" className="flex flex-col gap-3">
          <h2 className="text-2xl font-semibold">{en("title")}</h2>
          <p className="text-muted-foreground">{en("description")}</p>
          <Link href="/en" className="text-primary underline underline-offset-4">{en("home")}</Link>
        </section>
      </body>
    </html>
  );
}
