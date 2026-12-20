"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
}

export function MobileBottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-2.5 right-2.5 z-40 rounded-full bg-[#0b1024]/56 backdrop-blur-2xl backdrop-saturate-150 border border-white/22 shadow-[0_14px_36px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.28)] p-1.5"
    >
      <ul className="grid grid-cols-6 gap-0.5">
        {items.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[42px] items-center justify-center rounded-full px-1 text-[11px] sm:text-xs font-medium transition-all duration-200 whitespace-nowrap ${
                  isActive
                    ? "bg-white/[0.18] border border-white/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_4px_14px_rgba(56,189,248,0.18)] backdrop-blur-xl"
                    : "border border-transparent text-slate-200/85 hover:text-white hover:bg-white/[0.08]"
                }`}
              >
                {item.shortLabel}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
