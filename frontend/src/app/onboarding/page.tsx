"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/user-context";
import { usePublishers, useLanguages } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ArrowRight, CircleCheck, Newspaper, Globe } from "lucide-react";

type Step = 0 | 1 | 2;

const TOPIC_OPTIONS = [
  { id: "politics", label: "Politics", emoji: "\uD83C\uDFDB\uFE0F" },
  { id: "health", label: "Health", emoji: "\uD83C\uDFE5" },
  { id: "technology", label: "Tech", emoji: "\uD83D\uDCBB" },
  { id: "science", label: "Science", emoji: "\uD83D\uDD2C" },
  { id: "finance", label: "Finance", emoji: "\uD83D\uDCB0" },
  { id: "world", label: "World", emoji: "\uD83C\uDF0D" },
  { id: "sports", label: "Sports", emoji: "\u26BD" },
  { id: "entertainment", label: "Entertainment", emoji: "\uD83C\uDFAC" },
  { id: "business", label: "Business", emoji: "\uD83D\uDCBC" },
  { id: "environment", label: "Environment", emoji: "\uD83C\uDF3F" },
  { id: "education", label: "Education", emoji: "\uD83C\uDF93" },
  { id: "food", label: "Food", emoji: "\uD83C\uDF5C" },
  { id: "travel", label: "Travel", emoji: "\u2708\uFE0F" },
  { id: "gaming", label: "Gaming", emoji: "\uD83C\uDFAE" },
  { id: "property", label: "Property", emoji: "\uD83C\uDFE0" },
  { id: "law", label: "Law", emoji: "\u2696\uFE0F" },
  { id: "transport", label: "Transport", emoji: "\uD83D\uDE84" },
  { id: "arts", label: "Arts", emoji: "\uD83C\uDFA8" },
] as const;

const SELECTED_COLORS = [
  { bg: "#C2724A15", border: "#C2724A40", text: "#C2724A" },
  { bg: "#0D948815", border: "#0D948840", text: "#0D9488" },
  { bg: "#B8935A15", border: "#B8935A40", text: "#B8935A" },
  { bg: "#4A7EC215", border: "#4A7EC240", text: "#4A7EC2" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, completeOnboarding } = useUser();
  const { data: PUBLISHERS = [] } = usePublishers();
  const { data: LANGUAGES = [] } = useLanguages();
  const SG_PUBLISHERS = PUBLISHERS.filter((p) => p.region === "sg");
  const INTL_PUBLISHERS = PUBLISHERS.filter((p) => p.region === "international");
  const [step, setStep] = useState<Step>(0);
  const [selectedLang, setSelectedLang] = useState("en");
  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(new Set());
  const [selectedPublishers, setSelectedPublishers] = useState<Set<string>>(
    new Set()
  );

  // If already onboarded, redirect in effect, not during render
  useEffect(() => {
    if (user.onboardingComplete) {
      router.replace("/");
    }
  }, [user.onboardingComplete, router]);

  if (user.onboardingComplete) return null;

  const toggleTopic = (id: string) => {
    setSelectedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePublisher = (id: string) => {
    setSelectedPublishers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const canContinue =
    step === 0 ? !!selectedLang : step === 1 ? selectedTopics.size >= 3 : selectedPublishers.size >= 1;

  const getSelectedColor = (id: string) => {
    const arr = [...selectedTopics];
    const idx = arr.indexOf(id);
    return SELECTED_COLORS[idx % SELECTED_COLORS.length];
  };

  const getSelectedPubColor = (id: string) => {
    const arr = [...selectedPublishers];
    const idx = arr.indexOf(id);
    return SELECTED_COLORS[idx % SELECTED_COLORS.length];
  };

  const handleContinue = () => {
    if (step < 2) {
      setStep((step + 1) as Step);
    } else {
      completeOnboarding({
        language: selectedLang,
        topics: [...selectedTopics],
        publishers: [...selectedPublishers],
      });
      router.push("/");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAF9]">
      {/* Logo Header */}
      <div className="px-6 pt-10 pb-5 space-y-2">
        <h1
          className="text-[28px] font-bold tracking-tight text-[#C2724A]"
          style={{ fontFamily: "var(--font-dm-sans, DM Sans, sans-serif)" }}
        >
          TruthStake
        </h1>
        <p className="text-sm text-[#78716C]">Stake your credibility judgment</p>
      </div>

      {/* Step Content */}
      <div className="flex-1 overflow-y-auto">
        {step === 0 && (
          <div className="px-6 space-y-5">
            <div className="space-y-1">
              <h2 className="text-[15px] font-semibold text-[#292524]">
                Welcome! Choose your preferred language
              </h2>
              <p className="text-xs text-[#A8A29E]">
                You can change this later in settings
              </p>
            </div>

            <div className="space-y-2.5">
              {LANGUAGES.map((lang) => {
                const isSelected = selectedLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setSelectedLang(lang.code)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left transition-all",
                      isSelected
                        ? "bg-[#C2724A]/6 border-2 border-[#C2724A]"
                        : "border border-[#E7E5E4] hover:bg-[#F1F1F1]"
                    )}
                  >
                    <span className="text-2xl">{lang.flag}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#292524]">
                        {lang.name}
                      </p>
                      <p className="text-xs text-[#78716C]">{lang.nativeName}</p>
                    </div>
                    {isSelected && (
                      <CircleCheck className="h-5 w-5 text-[#C2724A] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="px-6 space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C2724A]">
                <span className="text-xs font-bold text-white">1</span>
              </div>
              <h2 className="text-[15px] font-semibold text-[#292524]">
                Choose topics you&apos;re interested in
              </h2>
            </div>
            <p className="text-xs text-[#A8A29E]">Select at least 3 topics</p>

            <div className="flex flex-wrap gap-2.5">
              {TOPIC_OPTIONS.map((topic) => {
                const isSelected = selectedTopics.has(topic.id);
                const color = isSelected ? getSelectedColor(topic.id) : null;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => toggleTopic(topic.id)}
                    className={cn(
                      "rounded-xl px-4 py-2.5 text-sm transition-all",
                      isSelected
                        ? "font-semibold border-2"
                        : "font-medium border border-[#E7E5E4] text-[#78716C] hover:bg-[#F1F1F1]"
                    )}
                    style={
                      isSelected && color
                        ? {
                            backgroundColor: color.bg,
                            borderColor: color.border,
                            color: color.text,
                          }
                        : undefined
                    }
                  >
                    {topic.emoji} {topic.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="px-6 space-y-5">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C2724A]">
                <span className="text-xs font-bold text-white">2</span>
              </div>
              <h2 className="text-[15px] font-semibold text-[#292524]">
                Choose publishers you&apos;re interested in
              </h2>
            </div>
            <p className="text-xs text-[#A8A29E]">Select at least 1 publisher</p>

            {/* Singapore */}
            <div className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[1.2px] text-[#A8A29E]">
                SINGAPORE
              </p>
              <div className="flex flex-wrap gap-2.5">
                {SG_PUBLISHERS.map((pub) => {
                  const isSelected = selectedPublishers.has(pub.id);
                  const color = isSelected ? getSelectedPubColor(pub.id) : null;
                  return (
                    <button
                      key={pub.id}
                      type="button"
                      onClick={() => togglePublisher(pub.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] transition-all",
                        isSelected
                          ? "font-semibold border-2"
                          : "font-medium border border-[#E7E5E4] text-[#78716C] hover:bg-[#F1F1F1]"
                      )}
                      style={
                        isSelected && color
                          ? {
                              backgroundColor: color.bg,
                              borderColor: color.border,
                              color: color.text,
                            }
                          : undefined
                      }
                    >
                      <Newspaper
                        className="h-4 w-4 shrink-0"
                        style={isSelected && color ? { color: color.text } : { color: "#78716C" }}
                      />
                      {pub.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* International */}
            <div className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[1.2px] text-[#A8A29E]">
                INTERNATIONAL
              </p>
              <div className="flex flex-wrap gap-2.5">
                {INTL_PUBLISHERS.map((pub) => {
                  const isSelected = selectedPublishers.has(pub.id);
                  const color = isSelected ? getSelectedPubColor(pub.id) : null;
                  return (
                    <button
                      key={pub.id}
                      type="button"
                      onClick={() => togglePublisher(pub.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] transition-all",
                        isSelected
                          ? "font-semibold border-2"
                          : "font-medium border border-[#E7E5E4] text-[#78716C] hover:bg-[#F1F1F1]"
                      )}
                      style={
                        isSelected && color
                          ? {
                              backgroundColor: color.bg,
                              borderColor: color.border,
                              color: color.text,
                            }
                          : undefined
                      }
                    >
                      <Globe
                        className="h-4 w-4 shrink-0"
                        style={isSelected && color ? { color: color.text } : { color: "#78716C" }}
                      />
                      {pub.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="sticky bottom-0 bg-[#FAFAF9] px-6 py-4 space-y-3 border-t border-[#E7E5E4]">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#C2724A]">
            {step === 0
              ? `${selectedLang ? "1" : "0"} language selected`
              : step === 1
              ? `${selectedTopics.size} of 3 selected`
              : `${selectedPublishers.size} selected`}
          </span>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((s) => (
              <div
                key={s}
                className={cn(
                  "h-1.5 rounded-full transition-colors",
                  s <= step ? "w-4 bg-[#C2724A]" : "w-1.5 bg-[#E7E5E4]"
                )}
              />
            ))}
          </div>
        </div>

        <button
          onClick={handleContinue}
          disabled={!canContinue}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-[10px] h-12 text-base font-bold text-white transition-all",
            canContinue
              ? "bg-[#C2724A] hover:bg-[#A85D3A]"
              : "bg-[#C2724A]/40 cursor-not-allowed"
          )}
        >
          {step === 2 ? "Get Started" : "Continue"}
          <ArrowRight className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );
}
