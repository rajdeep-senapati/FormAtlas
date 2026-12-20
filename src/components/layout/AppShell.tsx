import type { ReactNode } from "react";
import Link from "next/link";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { FormAtlasLogo } from "@/components/ui/FormAtlasLogo";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
}

const navItems: NavItem[] = [
  { label: "Overview", shortLabel: "Home", href: "/dashboard" },
  { label: "Anatomy", shortLabel: "Body", href: "/anatomy" },
  { label: "Training", shortLabel: "Train", href: "/training" },
  { label: "Nutrition", shortLabel: "Fuel", href: "/nutrition" },
  { label: "Progress", shortLabel: "Track", href: "/progress" },
  { label: "Companion", shortLabel: "Coach", href: "/companion" },
];

function BrandMark() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <FormAtlasLogo size={32} />
      <span className="text-sm font-semibold tracking-tight text-white">
        FormAtlas
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen text-text-primary flex overflow-x-hidden">
      {/* Floating Obsidian Glass Sidebar (Desktop) */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:w-56 lg:flex-col lg:fixed lg:top-4 lg:bottom-4 lg:left-4 rounded-3xl bento-glass-nav z-30"
      >
        <div className="flex h-16 items-center px-5 border-b border-white/10">
          <BrandMark />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium text-text-secondary hover:text-white hover:bg-white/5 transition-colors"
            >
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="p-3.5 border-t border-white/10">
          <AccountMenu />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-20 flex h-14 items-center justify-between border-b border-white/12 bg-[#080c1c]/55 backdrop-blur-xl px-4">
          <BrandMark />
          <Link
            href="/account"
            aria-label="Account"
            className="flex h-8 w-8 items-center justify-center rounded-full glass-optical-pill text-xs font-semibold text-white"
          >
            <span className="sr-only">Account</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" />
            </svg>
          </Link>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-7 lg:px-8 lg:py-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Floating Liquid Glass Bottom Navigation (Mobile & Tablet) */}
      <MobileBottomNav items={navItems} />
    </div>
  );
}
