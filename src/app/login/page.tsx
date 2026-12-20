import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your FormAtlas account.",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="min-h-screen text-text-primary flex items-center justify-center">
      <Suspense fallback={null}>
        <AuthCard mode="login" />
      </Suspense>
    </main>
  );
}
