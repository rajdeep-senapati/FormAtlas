import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://getformatlas.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "FormAtlas — Science-Backed Workout & Budget Diet Planner",
    template: "%s | FormAtlas",
  },
  description:
    "FormAtlas offers personalised workout plans built around your real equipment, ₹ INR budget-optimised nutrition plans, interactive 3D muscular anatomy, and a read-only AI Fitness Coach.",
  keywords: [
    "FormAtlas",
    "workout planner",
    "budget diet planner India",
    "personalised workout plan",
    "science-backed training",
    "3D anatomy fitness app",
    "AI fitness coach",
    "INR meal planner",
  ],
  authors: [{ name: "Rajdeep Senapati", url: "https://rajdeep-senapati.vercel.app" }],
  creator: "Rajdeep Senapati",
  publisher: "FormAtlas",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "FormAtlas — Science-Backed Workout & Budget Diet Planner",
    description:
      "Personalised workouts, ₹ INR budget-optimised meal plans, interactive 3D anatomy, and a read-only AI Fitness Coach.",
    url: SITE_URL,
    type: "website",
    locale: "en_IN",
    siteName: "FormAtlas",
  },
  twitter: {
    card: "summary_large_image",
    title: "FormAtlas — Science-Backed Workout & Budget Diet Planner",
    description:
      "Personalised workouts, ₹ INR budget meal plans, interactive 3D anatomy, and a read-only AI Fitness Coach.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full text-text-primary flex flex-col selection:bg-sky-400/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
