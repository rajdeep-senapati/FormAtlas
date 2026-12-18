import type { ReactNode } from "react";
import Link from "next/link";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
}

const navItems: NavItem[] = [
  { label: "Overview", shortLabel: "Home", href: "/" },
  { label: "Anatomy", shortLabel: "Body", href: "/anatomy" },
  { label: "Training", shortLabel: "Train", href: "/#training" },
  { label: "Nutrition", shortLabel: "Fuel", href: "/#nutrition" },
];

function BrandMark() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-xl bento-pink-peach">
        <span className="text-xs font-bold text-white tracking-tight">FA</span>
      </div>
      <span className="text-sm font-semibold tracking-tight text-white">
        FormAtlas
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-text-primary flex overflow-x-hidden">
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
          <div className="flex items-center gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bento-sky text-xs font-semibold text-white">
              AM
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">
                Alex Mercer
              </p>
              <p className="text-[11px] text-text-muted truncate">
                Sample Profile
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-20 flex h-14 items-center justify-between border-b border-white/10 bg-black/80 backdrop-blur-xl px-4">
          <BrandMark />
          <div
            aria-label="Athlete profile"
            className="flex h-8 w-8 items-center justify-center rounded-full bento-sky text-xs font-semibold text-white"
          >
            AM
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-7 lg:px-8 lg:py-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Floating Glass Bottom Navigation (Mobile & Tablet) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 rounded-full bento-glass-nav px-2 py-1.5"
      >
        <ul className="grid grid-cols-4 gap-1">
          {navItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-[44px] items-center justify-center rounded-full px-2 text-xs font-medium text-text-secondary hover:text-white hover:bg-white/5 transition-colors"
              >
                {item.shortLabel}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
