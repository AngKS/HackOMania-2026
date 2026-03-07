"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TopicChip } from "@/components/shared/topic-chip";
import { getArticle, getRoundForArticle } from "@/lib/data/fake";
import { ArrowLeft, Lock, ShieldQuestion } from "lucide-react";

export default function ArticleViewPage() {
  const params = useParams();
  const router = useRouter();
  const articleId = params.id as string;
  const article = getArticle(articleId);
  const round = article ? getRoundForArticle(article.article_id) : null;

  const [canVote, setCanVote] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Scroll detection: unlock vote when user reaches the bottom
  useEffect(() => {
    if (!endRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setCanVote(true);
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, []);

  if (!article || !round) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-muted-foreground">
        Article not found
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background pb-24">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/80 backdrop-blur-xl px-4 py-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-muted hover:bg-surface-elevated transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <TopicChip topic={article.topic} />
      </div>

      {/* Article body */}
      <article className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
        <h1 className="font-headline text-2xl sm:text-3xl font-bold leading-tight tracking-tight mb-4">
          {article.headline}
        </h1>

        {article.published_date && (
          <p className="text-xs text-muted-foreground mb-6">
            Published:{" "}
            {new Date(article.published_date).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        )}

        {/* Source hidden notice */}
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-4 py-3 mb-8">
          <ShieldQuestion className="h-4 w-4 text-primary shrink-0" />
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              Source hidden
            </span>{" "}
            — The publisher will be revealed after you vote and the round
            settles.
          </p>
        </div>

        {/* Full text */}
        <div className="prose prose-invert prose-sm max-w-none">
          {article.article_text.split("\n\n").map((paragraph, i) => (
            <p
              key={i}
              className="text-sm leading-relaxed text-foreground/85 mb-4"
            >
              {paragraph}
            </p>
          ))}
        </div>

        {/* Scroll sentinel */}
        <div ref={endRef} className="h-1" />
      </article>

      {/* Fixed bottom vote CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-border bg-card/90 backdrop-blur-xl px-4 py-4 safe-bottom">
        <div className="mx-auto max-w-2xl">
          {canVote ? (
            <Button
              onClick={() => router.push(`/vote/${article.article_id}`)}
              className="w-full h-12 text-base font-semibold"
              size="lg"
            >
              Vote Now
            </Button>
          ) : (
            <Button
              disabled
              variant="secondary"
              className="w-full h-12 text-base"
              size="lg"
            >
              <Lock className="mr-2 h-4 w-4" />
              Finish reading to unlock voting
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
