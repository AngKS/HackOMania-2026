"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Trophy, Briefcase } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/topics", label: "Topics", icon: LayoutGrid },
  { href: "/results", label: "Results", icon: Trophy },
  { href: "/portfolio", label: "Portfolio", icon: Briefcase },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl border-t border-[#E7E5E4] bg-[#FAFAF9] safe-bottom">
      <div className="mx-auto flex max-w-lg items-center justify-around py-2 px-6">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-col items-center gap-1 px-4 py-1.5 text-[11px] transition-colors",
                isActive
                  ? "text-[#C2724A]"
                  : "text-[#A8A29E] hover:text-[#78716C]"
              )}
            >
              <Icon className="h-6 w-6" strokeWidth={isActive ? 2 : 1.5} />
              <span className={cn("font-medium", isActive && "font-semibold")}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
