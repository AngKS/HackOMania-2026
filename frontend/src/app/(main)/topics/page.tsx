"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TopicChip } from "@/components/shared/topic-chip";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { OddsBar } from "@/components/shared/odds-bar";
import { CreditDisplay } from "@/components/shared/credit-display";
import {
  ARTICLES,
  ROUNDS,
  CURRENT_USER,
  getArticlesForTopic,
  getRoundForArticle,
} from "@/lib/data/fake";
import { TOPIC_LABELS, type Topic } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { Clock, TrendingUp, Flame } from "lucide-react";

// Fixed first 3 + user preference topics
const FIXED_TABS: Topic[] = ["trending", "breaking", "news"];
const USER_TABS: Topic[] = CURRENT_USER.topics.filter(
  (t) => !FIXED_TABS.includes(t)
);
const ALL_TABS = [...FIXED_TABS, ...USER_TABS];

export default function TopicsPage() {
  return (
    <Suspense>
      <TopicsContent />
    </Suspense>
  );
}

function TopicsContent() {
  const searchParams = useSearchParams();
  const initialTopic = (searchParams.get("t") as Topic) || "trending";
  const [activeTopic, setActiveTopic] = useState<Topic>(
    ALL_TABS.includes(initialTopic) ? initialTopic : "trending"
  );

  const articles = getArticlesForTopic(activeTopic);

  return (
    <div className="space-y-0">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="px-4 pt-5 pb-2 sm:px-6">
          <h1 className="font-headline text-2xl font-bold tracking-tight">
            Topics
          </h1>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 overflow-x-auto scrollbar-hide px-4 pb-3 sm:px-6">
          {ALL_TABS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setActiveTopic(topic)}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-all whitespace-nowrap",
                activeTopic === topic
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {TOPIC_LABELS[topic]}
            </button>
          ))}
        </div>
      </div>

      {/* Article list */}
      <div className="px-4 py-4 space-y-4 sm:px-6">
        {articles.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground text-sm">
            No articles in this topic yet.
          </div>
        ) : (
          articles.map((article) => {
            const round = getRoundForArticle(article.article_id);
            if (!round) return null;

            return (
              <Link
                key={article.article_id}
                href={`/article/${article.article_id}`}
              >
                <Card className="overflow-hidden hover:bg-surface-elevated transition-colors cursor-pointer border-border">
                  {/* Image placeholder */}
                  <div className="aspect-[16/7] bg-gradient-to-br from-primary/10 via-muted to-surface-elevated flex items-center justify-center">
                    <Flame className="h-12 w-12 text-primary/30" />
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <TopicChip topic={article.topic} />
                      {round.status === "open" && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-primary/30 text-primary"
                        >
                          OPEN
                        </Badge>
                      )}
                    </div>

                    <h2 className="font-headline text-lg font-bold leading-snug">
                      {article.headline}
                    </h2>

                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {article.article_text.slice(0, 150)}...
                    </p>

                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <CountdownTimer closesAt={round.closes_at} />
                      </span>
                      <span className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" />
                        <CreditDisplay
                          amount={round.total_credits_staked}
                          size="sm"
                          showIcon={false}
                        />{" "}
                        staked
                      </span>
                    </div>

                    <OddsBar tallies={round.tallies} />
                  </div>
                </Card>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
