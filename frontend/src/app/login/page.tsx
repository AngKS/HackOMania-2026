"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/user-context";
import { LogIn, FlaskConical } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { user, loginWithBackend, loginAsFakeUser } = useUser();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Already logged in — redirect
  useEffect(() => {
    if (user.isLoggedIn) {
      router.replace(user.onboardingComplete ? "/" : "/onboarding");
    }
  }, [user.isLoggedIn, user.onboardingComplete, router]);

  if (user.isLoggedIn) return null;

  const handleDevLogin = async () => {
    setError("");
    setLoading(true);
    try {
      await loginWithBackend();
      router.push("/");
    } catch {
      setError("Backend unavailable. Try the demo login below.");
    } finally {
      setLoading(false);
    }
  };

  const handleFakeUserLogin = async () => {
    setLoading(true);
    await loginAsFakeUser();
    router.push("/");
    setLoading(false);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAF9]">
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm space-y-8">
          {/* Logo */}
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-bold tracking-tight text-[#C2724A]">
              TruthStake
            </h1>
            <p className="text-sm text-[#78716C]">
              Stake your credibility judgment
            </p>
          </div>

          {/* Dev Login */}
          <div className="space-y-4">
            <button
              onClick={handleDevLogin}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl h-12 text-base font-bold text-white bg-[#C2724A] hover:bg-[#A85D3A] transition-all disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {loading ? "Signing in…" : "Sign In (Dev)"}
            </button>

            {error && (
              <p className="text-xs text-red-500 font-medium text-center">{error}</p>
            )}
          </div>

          {/* Demo login fallback */}
          <button
            onClick={handleFakeUserLogin}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C2724A]/40 bg-[#C2724A]/5 px-4 py-3 text-sm font-semibold text-[#C2724A] hover:bg-[#C2724A]/10 transition-colors disabled:opacity-50"
          >
            <FlaskConical className="h-4 w-4" />
            Demo Login (offline fallback)
          </button>

          <p className="text-center text-[11px] text-[#A8A29E]">
            Dev login creates a test account automatically
          </p>
        </div>
      </div>
    </div>
  );
}
