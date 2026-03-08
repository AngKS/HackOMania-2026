"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useUser } from "@/lib/user-context";
import { useOnlineCount } from "@/hooks/use-online-count";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/articles", label: "Articles" },
  { href: "/results", label: "Results" },
  { href: "/source-map", label: "Source Map" },
] as const;

export function TopNav() {
  const pathname = usePathname();
  const { user } = useUser();
  const { data: online } = useOnlineCount();

  const initials = (user.username || "?").slice(0, 2).toUpperCase();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-[#E7E5E4] bg-[#FAFAF9]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-2.5">
        {/* Left: Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#C2724A] to-[#B8935A] flex items-center justify-center">
            <span className="text-xs font-bold text-white">T</span>
          </div>
          <span className="text-lg font-bold text-[#292524] tracking-tight">
            TruthStake
          </span>
        </Link>

        {/* Center: Nav links */}
        <div className="hidden sm:flex items-center gap-1">
          {NAV_LINKS.map(({ href, label }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "text-[#C2724A] font-semibold bg-[#C2724A]/5"
                    : "text-[#78716C] hover:text-[#292524] hover:bg-[#F1F1F1]"
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Right: Online count + Credits + Avatar */}
        <div className="flex items-center gap-3 shrink-0">
          {online && online.online_users > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E7E5E4] bg-white" title={`${online.human_users} users, ${online.agent_count} AI agents`}>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0D9488] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0D9488]" />
              </span>
              <span className="font-credit text-sm font-semibold text-[#292524]">
                {online.online_users}
              </span>
              <span className="text-xs text-[#A8A29E]">online</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E7E5E4] bg-white">
            <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
            <span className="font-credit text-sm font-semibold text-[#C2724A]">
              {user.credits.toLocaleString()} Credits
            </span>
          </div>
          <Link
            href="/profile"
            className="w-8 h-8 rounded-full bg-gradient-to-br from-[#C2724A] to-[#B8935A] flex items-center justify-center hover:opacity-90 transition-opacity"
          >
            <span className="text-[11px] font-bold text-white">{initials}</span>
          </Link>
        </div>
      </div>

      {/* Mobile nav links */}
      <div className="flex sm:hidden items-center justify-around border-t border-[#E7E5E4] px-2 py-1.5">
        {NAV_LINKS.map(({ href, label }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                isActive
                  ? "text-[#C2724A] font-semibold"
                  : "text-[#A8A29E] hover:text-[#292524]"
              )}
            >
              {label}
            </Link>
          );
        })}
        <Link
          href="/profile"
          className={cn(
            "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
            pathname.startsWith("/profile")
              ? "text-[#C2724A] font-semibold"
              : "text-[#A8A29E] hover:text-[#292524]"
          )}
        >
          Profile
        </Link>
      </div>
    </nav>
  );
}
