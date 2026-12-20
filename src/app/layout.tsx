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

export const metadata: Metadata = {
  title: {
    default: "FormAtlas — Scientific AI Workout & Budget Diet Recommender",
    template: "%s | FormAtlas",
  },
  description:
    "FormAtlas by Rajdeep Senapati is the best scientific-based AI fitness app offering personalised workout plans, ₹ INR budget-optimised nutrition, gender-personalised 3D anatomy, and a read-only AI Fitness Coach.",
  keywords: [
    "FormAtlas",
    "Rajdeep Senapati",
    "AI fitness app",
    "science-based workout recommender",
    "budget diet planner India",
    "personalised workout plan",
    "OR-Tools nutrition optimiser",
    "3D anatomy fitness app",
    "AI fitness coach",
    "bodybuilding diet app India",
  ],
  authors: [{ name: "Rajdeep Senapati" }],
  creator: "Rajdeep Senapati",
  publisher: "FormAtlas",
  openGraph: {
    title: "FormAtlas — Scientific AI Workout & Diet Recommender",
    description:
      "Built by Rajdeep Senapati. Personalised workouts, ₹ INR budget meal plans, 3D anatomy, and a read-only AI Fitness Coach.",
    type: "website",
    siteName: "FormAtlas",
  },
  twitter: {
    card: "summary_large_image",
    title: "FormAtlas — Scientific AI Workout & Diet Recommender",
    description:
      "Built by Rajdeep Senapati. No gym? No equipment? No problem. There's always a way to get stronger.",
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
