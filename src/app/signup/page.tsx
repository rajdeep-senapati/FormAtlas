import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create your FormAtlas account.",
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <main className="min-h-screen text-text-primary flex items-center justify-center">
      <Suspense fallback={null}>
        <AuthCard mode="signup" />
      </Suspense>
    </main>
  );
}
