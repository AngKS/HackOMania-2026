"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { BottomNav } from "@/components/shared/bottom-nav";
import { useUser } from "@/lib/user-context";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isReady } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!isReady) return;
    if (!user.isLoggedIn) {
      router.replace("/login");
    } else if (!user.onboardingComplete) {
      router.replace("/onboarding");
    }
  }, [isReady, user.isLoggedIn, user.onboardingComplete, router]);

  // Show nothing while loading or redirecting
  if (!isReady || !user.isLoggedIn || !user.onboardingComplete) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAFAF9]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#E7E5E4] border-t-[#C2724A]" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FAFAF9] pb-20">
      {children}
      <BottomNav />
    </div>
  );
}
