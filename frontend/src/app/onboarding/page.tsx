"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TopicChip } from "@/components/shared/topic-chip";
import { SOURCES } from "@/lib/data/fake";
import { TOPIC_LABELS, type Topic } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { Check, ChevronRight, Newspaper } from "lucide-react";

const ALL_TOPICS = Object.keys(TOPIC_LABELS) as Topic[];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedTopics, setSelectedTopics] = useState<Set<Topic>>(new Set());
  const [selectedPublishers, setSelectedPublishers] = useState<Set<string>>(
    new Set()
  );

  const toggleTopic = (topic: Topic) => {
    setSelectedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topic)) next.delete(topic);
      else next.add(topic);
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

  const handleFinish = () => {
    // In production, save preferences to backend
    router.push("/");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* Progress bar */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl px-6 pt-4 pb-2">
        <div className="flex items-center gap-2 mb-4">
          <div
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              step >= 1 ? "bg-primary" : "bg-muted"
            )}
          />
          <div
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              step >= 2 ? "bg-primary" : "bg-muted"
            )}
          />
        </div>
        <p className="text-xs text-muted-foreground font-medium">
          Step {step} of 2
        </p>
      </div>

      {step === 1 ? (
        /* ── Step 1: Topic Selection ── */
        <div className="flex-1 px-6 py-6">
          <h1 className="font-headline text-3xl font-bold tracking-tight mb-2">
            What interests you?
          </h1>
          <p className="text-muted-foreground text-sm mb-8">
            Pick at least 3 topics to personalize your feed.
          </p>
          <div className="flex flex-wrap gap-3">
            {ALL_TOPICS.map((topic) => (
              <TopicChip
                key={topic}
                topic={topic}
                size="md"
                selected={selectedTopics.has(topic)}
                onClick={() => toggleTopic(topic)}
              />
            ))}
          </div>
        </div>
      ) : (
        /* ── Step 2: Publisher Selection ── */
        <div className="flex-1 px-6 py-6">
          <h1 className="font-headline text-3xl font-bold tracking-tight mb-2">
            Follow publishers
          </h1>
          <p className="text-muted-foreground text-sm mb-8">
            We&apos;ll prioritize articles from sources you follow.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {SOURCES.map((source) => {
              const isSelected = selectedPublishers.has(source.source_id);
              return (
                <button
                  key={source.source_id}
                  type="button"
                  onClick={() => togglePublisher(source.source_id)}
                  className={cn(
                    "relative flex flex-col items-center gap-3 rounded-xl border p-5 transition-all",
                    isSelected
                      ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                      : "border-border bg-card hover:bg-surface-elevated"
                  )}
                >
                  {isSelected && (
                    <div className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                      <Check className="h-3 w-3 text-primary-foreground" />
                    </div>
                  )}
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                    <Newspaper className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold">{source.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {source.domain}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom CTA */}
      <div className="sticky bottom-0 border-t border-border bg-card/80 backdrop-blur-xl px-6 py-4 safe-bottom">
        {step === 1 ? (
          <Button
            onClick={() => setStep(2)}
            disabled={selectedTopics.size < 3}
            className="w-full h-12 text-base font-semibold"
            size="lg"
          >
            Continue
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        ) : (
          <Button
            onClick={handleFinish}
            disabled={selectedPublishers.size < 1}
            className="w-full h-12 text-base font-semibold"
            size="lg"
          >
            Get Started
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        )}
        {step === 1 && selectedTopics.size < 3 && (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Select {3 - selectedTopics.size} more topic
            {3 - selectedTopics.size !== 1 ? "s" : ""}
          </p>
        )}
      </div>
    </div>
  );
}
