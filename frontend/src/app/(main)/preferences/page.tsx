"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/user-context";
import { usePublishers, useLanguages } from "@/lib/queries";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  CircleCheck,
  Newspaper,
  Globe,
  Languages,
  Tag,
  BookOpen,
  CheckCircle2,
} from "lucide-react";

const TOPIC_OPTIONS = [
  { id: "politics", label: "Politics", emoji: "🏛️" },
  { id: "health", label: "Health", emoji: "🏥" },
  { id: "technology", label: "Tech", emoji: "💻" },
  { id: "science", label: "Science", emoji: "🔬" },
  { id: "finance", label: "Finance", emoji: "💰" },
  { id: "world", label: "World", emoji: "🌍" },
  { id: "sports", label: "Sports", emoji: "⚽" },
  { id: "entertainment", label: "Entertainment", emoji: "🎬" },
  { id: "business", label: "Business", emoji: "💼" },
  { id: "environment", label: "Environment", emoji: "🌿" },
  { id: "education", label: "Education", emoji: "🎓" },
  { id: "food", label: "Food", emoji: "🍜" },
  { id: "travel", label: "Travel", emoji: "✈️" },
  { id: "gaming", label: "Gaming", emoji: "🎮" },
  { id: "property", label: "Property", emoji: "🏠" },
  { id: "law", label: "Law", emoji: "⚖️" },
  { id: "transport", label: "Transport", emoji: "🚄" },
  { id: "arts", label: "Arts", emoji: "🎨" },
] as const;

const CHIP_COLORS = [
  { bg: "#C2724A15", border: "#C2724A40", text: "#C2724A" },
  { bg: "#0D948815", border: "#0D948840", text: "#0D9488" },
  { bg: "#B8935A15", border: "#B8935A40", text: "#B8935A" },
  { bg: "#4A7EC215", border: "#4A7EC240", text: "#4A7EC2" },
];

type Tab = "language" | "topics" | "publishers";

export default function PreferencesPage() {
  const router = useRouter();
  const { user, updatePreferences } = useUser();
  const { data: PUBLISHERS = [] } = usePublishers();
  const { data: LANGUAGES = [] } = useLanguages();
  const SG_PUBLISHERS = PUBLISHERS.filter((p) => p.region === "sg");
  const INTL_PUBLISHERS = PUBLISHERS.filter((p) => p.region === "international");

  const [activeTab, setActiveTab] = useState<Tab>("language");
  const [selectedLang, setSelectedLang] = useState(user.language ?? "en");
  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(
    new Set(user.topics ?? [])
  );
  const [selectedPublishers, setSelectedPublishers] = useState<Set<string>>(
    new Set(user.publishers ?? [])
  );
  const [saved, setSaved] = useState(false);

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

  const getTopicColor = (id: string) => {
    const arr = [...selectedTopics];
    return CHIP_COLORS[arr.indexOf(id) % CHIP_COLORS.length];
  };

  const getPubColor = (id: string) => {
    const arr = [...selectedPublishers];
    return CHIP_COLORS[arr.indexOf(id) % CHIP_COLORS.length];
  };

  const handleSave = () => {
    updatePreferences({
      language: selectedLang,
      topics: [...selectedTopics],
      publishers: [...selectedPublishers],
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: string }[] = [
    {
      id: "language",
      label: "Language",
      icon: <Languages className="h-4 w-4" />,
    },
    {
      id: "topics",
      label: "Topics",
      icon: <Tag className="h-4 w-4" />,
      count: selectedTopics.size > 0 ? String(selectedTopics.size) : undefined,
    },
    {
      id: "publishers",
      label: "Publishers",
      icon: <BookOpen className="h-4 w-4" />,
      count:
        selectedPublishers.size > 0
          ? String(selectedPublishers.size)
          : undefined,
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAF9]">
      {/* Header */}
      <header className="flex items-center gap-3 px-5 py-4 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <button
          onClick={() => router.back()}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F1F1F1] transition-colors"
        >
          <ArrowLeft className="h-5 w-5 text-[#292524]" />
        </button>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-[#292524] tracking-tight">
            Preferences
          </h1>
          <p className="text-xs text-[#A8A29E]">@{user.username}</p>
        </div>
        <button
          onClick={handleSave}
          className={cn(
            "flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-sm font-bold transition-all",
            saved
              ? "bg-[#0D9488]/15 text-[#0D9488]"
              : "bg-[#C2724A] text-white hover:bg-[#A85D3A]"
          )}
        >
          {saved ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              Saved
            </>
          ) : (
            "Save"
          )}
        </button>
      </header>

      {/* Tab bar */}
      <div className="flex border-b border-[#E7E5E4] bg-[#FAFAF9] px-5 gap-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium border-b-2 transition-colors",
              activeTab === tab.id
                ? "border-[#C2724A] text-[#C2724A]"
                : "border-transparent text-[#78716C] hover:text-[#292524]"
            )}
          >
            {tab.icon}
            {tab.label}
            {tab.count && (
              <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#C2724A] px-1 text-[10px] font-bold text-white">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto">
        {/* ── Language ── */}
        {activeTab === "language" && (
          <div className="px-5 py-5 space-y-3">
            <p className="text-[11px] font-semibold tracking-[1.2px] text-[#A8A29E]">
              DISPLAY LANGUAGE
            </p>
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
                      : "border border-[#E7E5E4] bg-white hover:bg-[#F1F1F1]"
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
        )}

        {/* ── Topics ── */}
        {activeTab === "topics" && (
          <div className="px-5 py-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold tracking-[1.2px] text-[#A8A29E]">
                PREFERRED TOPICS
              </p>
              <span className="text-[11px] text-[#A8A29E]">
                {selectedTopics.size} selected
              </span>
            </div>
            <p className="text-xs text-[#78716C]">
              Articles from these topics will be surfaced first in your feed.
            </p>
            <div className="flex flex-wrap gap-2.5">
              {TOPIC_OPTIONS.map((topic) => {
                const isSelected = selectedTopics.has(topic.id);
                const color = isSelected ? getTopicColor(topic.id) : null;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => toggleTopic(topic.id)}
                    className={cn(
                      "rounded-xl px-4 py-2.5 text-sm transition-all",
                      isSelected
                        ? "font-semibold border-2"
                        : "font-medium border border-[#E7E5E4] bg-white text-[#78716C] hover:bg-[#F1F1F1]"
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

        {/* ── Publishers ── */}
        {activeTab === "publishers" && (
          <div className="px-5 py-5 space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold tracking-[1.2px] text-[#A8A29E]">
                FOLLOWED PUBLISHERS
              </p>
              <span className="text-[11px] text-[#A8A29E]">
                {selectedPublishers.size} selected
              </span>
            </div>
            <p className="text-xs text-[#78716C]">
              Articles from followed publishers are prioritised in your feed.
            </p>

            {/* Singapore */}
            <div className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[1.2px] text-[#A8A29E]">
                SINGAPORE
              </p>
              <div className="flex flex-wrap gap-2.5">
                {SG_PUBLISHERS.map((pub) => {
                  const isSelected = selectedPublishers.has(pub.id);
                  const color = isSelected ? getPubColor(pub.id) : null;
                  return (
                    <button
                      key={pub.id}
                      type="button"
                      onClick={() => togglePublisher(pub.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] transition-all",
                        isSelected
                          ? "font-semibold border-2"
                          : "font-medium border border-[#E7E5E4] bg-white text-[#78716C] hover:bg-[#F1F1F1]"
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
                        style={
                          isSelected && color
                            ? { color: color.text }
                            : { color: "#78716C" }
                        }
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
                  const color = isSelected ? getPubColor(pub.id) : null;
                  return (
                    <button
                      key={pub.id}
                      type="button"
                      onClick={() => togglePublisher(pub.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] transition-all",
                        isSelected
                          ? "font-semibold border-2"
                          : "font-medium border border-[#E7E5E4] bg-white text-[#78716C] hover:bg-[#F1F1F1]"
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
                        style={
                          isSelected && color
                            ? { color: color.text }
                            : { color: "#78716C" }
                        }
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

      {/* Current user summary card at bottom */}
      <div className="border-t border-[#E7E5E4] bg-[#FAFAF9] px-5 py-4">
        <div className="rounded-xl bg-[#F1F1F1] px-4 py-3 space-y-1">
          <p className="text-[10px] font-semibold tracking-[1px] text-[#A8A29E]">
            CURRENT SETTINGS
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#78716C]">
            <span>
              <span className="font-semibold text-[#292524]">Lang:</span>{" "}
              {LANGUAGES.find((l) => l.code === selectedLang)?.name ?? selectedLang}
            </span>
            <span>
              <span className="font-semibold text-[#292524]">Topics:</span>{" "}
              {selectedTopics.size}
            </span>
            <span>
              <span className="font-semibold text-[#292524]">Publishers:</span>{" "}
              {selectedPublishers.size}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
