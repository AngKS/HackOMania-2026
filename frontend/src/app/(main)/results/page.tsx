"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TopicChip } from "@/components/shared/topic-chip";
import { OddsBar } from "@/components/shared/odds-bar";
import { CreditDisplay } from "@/components/shared/credit-display";
import {
  getSettledRounds,
  getArticle,
  getSource,
  getUserVote,
} from "@/lib/data/fake";
import { VOTE_CHOICE_CONFIG } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  XCircle,
  Newspaper,
  Trophy,
  TrendingDown,
} from "lucide-react";

type Filter = "all" | "won" | "lost";

export default function ResultsPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const settledRounds = getSettledRounds();

  const filteredRounds = settledRounds.filter((round) => {
    const vote = getUserVote(round.round_id);
    if (!vote) return filter === "all";
    if (filter === "won") return vote.is_correct === true;
    if (filter === "lost") return vote.is_correct === false;
    return true;
  });

  return (
    <div className="space-y-0">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="px-4 pt-5 pb-3 sm:px-6">
          <h1 className="font-headline text-2xl font-bold tracking-tight mb-4">
            Results
          </h1>
          <div className="flex gap-2">
            {(["all", "won", "lost"] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-all capitalize",
                  filter === f
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results list */}
      <div className="px-4 py-4 space-y-3 sm:px-6">
        {filteredRounds.length === 0 ? (
          <div className="py-20 text-center">
            <Trophy className="mx-auto h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="text-sm text-muted-foreground">
              No results yet. Start voting to see your outcomes here!
            </p>
          </div>
        ) : (
          filteredRounds.map((round) => {
            const article = getArticle(round.article_id);
            const vote = getUserVote(round.round_id);
            const source = article ? getSource(article.source_id) : null;
            if (!article) return null;

            const isCorrect = vote?.is_correct;
            const payout = vote?.payout_received ?? 0;
            const staked = vote?.credits_staked ?? 0;

            return (
              <Card
                key={round.round_id}
                className="p-4 space-y-3 border-border"
              >
                {/* Status + topic */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TopicChip topic={article.topic} />
                    <Badge
                      variant="outline"
                      className="text-[10px] border-muted-foreground/30 text-muted-foreground"
                    >
                      SETTLED
                    </Badge>
                  </div>
                  {vote && (
                    <div className="flex items-center gap-1.5">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-credible" />
                          <span className="text-xs font-semibold text-credible">
                            Correct
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-not-credible" />
                          <span className="text-xs font-semibold text-not-credible">
                            Incorrect
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Headline */}
                <h3 className="font-headline text-base font-semibold leading-snug">
                  {article.headline}
                </h3>

                {/* Revealed source */}
                {source && (
                  <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2">
                    <Newspaper className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs font-semibold">{source.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {source.domain} &middot;{" "}
                        <span
                          className={cn(
                            "font-medium",
                            source.is_credible
                              ? "text-credible"
                              : "text-not-credible"
                          )}
                        >
                          {source.is_credible ? "Credible" : "Not Credible"}
                        </span>
                      </p>
                    </div>
                  </div>
                )}

                {/* Odds bar */}
                <OddsBar tallies={round.tallies} />

                {/* Vote details */}
                {vote && (
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <div className="text-xs text-muted-foreground">
                      Your vote:{" "}
                      <span
                        className={cn(
                          "font-semibold",
                          VOTE_CHOICE_CONFIG[vote.vote_choice].color
                        )}
                      >
                        {VOTE_CHOICE_CONFIG[vote.vote_choice].label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-muted-foreground">
                        Staked: <CreditDisplay amount={staked} size="sm" />
                      </span>
                      {isCorrect ? (
                        <span className="flex items-center gap-1 text-credible font-semibold">
                          <Trophy className="h-3 w-3" />+{payout}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-not-credible font-semibold">
                          <TrendingDown className="h-3 w-3" />-{staked}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
