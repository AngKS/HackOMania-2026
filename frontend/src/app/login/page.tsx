"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/user-context";
import { cn } from "@/lib/utils";
import { LogIn, User, Eye, EyeOff, FlaskConical } from "lucide-react";

const MOCK_ACCOUNTS = [
  { username: "truthseeker42", password: "demo123", display: "Truth Seeker" },
  { username: "newsjunkie", password: "demo123", display: "News Junkie" },
  { username: "factchecker", password: "demo123", display: "Fact Checker" },
];

export default function LoginPage() {
  const router = useRouter();
  const { user, login, loginAsFakeUser } = useUser();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  // Already logged in — redirect in effect, not during render
  useEffect(() => {
    if (user.isLoggedIn) {
      router.replace(user.onboardingComplete ? "/" : "/onboarding");
    }
  }, [user.isLoggedIn, user.onboardingComplete, router]);

  if (user.isLoggedIn) return null;

  const handleLogin = () => {
    setError("");
    const account = MOCK_ACCOUNTS.find(
      (a) => a.username === username && a.password === password
    );
    if (account) {
      login(account.username);
      router.push("/onboarding");
    } else {
      setError("Invalid username or password. Try demo123.");
    }
  };

  const handleQuickLogin = (account: (typeof MOCK_ACCOUNTS)[number]) => {
    login(account.username);
    router.push("/onboarding");
  };

  const handleFakeUserLogin = () => {
    loginAsFakeUser();
    router.push("/");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAF9]">
      {/* Header area */}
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

          {/* Login form */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#78716C]">
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E]" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full rounded-xl border border-[#E7E5E4] bg-white pl-10 pr-4 py-3 text-sm text-[#292524] placeholder:text-[#A8A29E] focus:border-[#C2724A] focus:outline-none focus:ring-1 focus:ring-[#C2724A]"
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#78716C]">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-[#E7E5E4] bg-white pl-4 pr-10 py-3 text-sm text-[#292524] placeholder:text-[#A8A29E] focus:border-[#C2724A] focus:outline-none focus:ring-1 focus:ring-[#C2724A]"
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A8A29E] hover:text-[#78716C]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-500 font-medium">{error}</p>
            )}

            <button
              onClick={handleLogin}
              className="flex w-full items-center justify-center gap-2 rounded-xl h-12 text-base font-bold text-white bg-[#C2724A] hover:bg-[#A85D3A] transition-all"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
          </div>

          {/* Skip to preferences test */}
          <button
            onClick={handleFakeUserLogin}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C2724A]/40 bg-[#C2724A]/5 px-4 py-3 text-sm font-semibold text-[#C2724A] hover:bg-[#C2724A]/10 transition-colors"
          >
            <FlaskConical className="h-4 w-4" />
            Test Preferences (skip login &amp; onboarding)
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-[#E7E5E4]" />
            <span className="text-xs text-[#A8A29E]">or try a mock account</span>
            <div className="flex-1 h-px bg-[#E7E5E4]" />
          </div>

          {/* Quick login buttons */}
          <div className="space-y-2.5">
            {MOCK_ACCOUNTS.map((account) => (
              <button
                key={account.username}
                onClick={() => handleQuickLogin(account)}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E7E5E4] bg-white px-4 py-3 text-left hover:bg-[#F1F1F1] transition-colors"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C2724A]/10">
                  <User className="h-4 w-4 text-[#C2724A]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#292524]">
                    {account.display}
                  </p>
                  <p className="text-xs text-[#A8A29E]">@{account.username}</p>
                </div>
                <LogIn className="h-4 w-4 text-[#A8A29E]" />
              </button>
            ))}
          </div>

          <p className="text-center text-[11px] text-[#A8A29E]">
            Password for all mock accounts: <span className="font-mono font-medium text-[#78716C]">demo123</span>
          </p>
        </div>
      </div>
    </div>
  );
}
