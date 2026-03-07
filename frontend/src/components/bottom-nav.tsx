"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Vote, BarChart3, Wallet } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/vote", label: "Vote", icon: Vote },
  { href: "/results", label: "Results", icon: BarChart3 },
  { href: "/portfolio", label: "Portfolio", icon: Wallet },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#1e1e2e] bg-[#0a0a0f]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-lg items-center justify-around px-2 py-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-4 py-1.5 transition-colors ${
                isActive
                  ? "text-[#e8e8f0]"
                  : "text-[#44445a] hover:text-[#8888a0]"
              }`}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={isActive ? 2.2 : 1.5}
              />
              <span className="text-[10px] font-medium">{label}</span>
              {isActive && (
                <span className="absolute -top-px left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-[#00d4aa]" />
              )}
            </Link>
          );
        })}
      </div>
      {/* Safe area padding for mobile */}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
