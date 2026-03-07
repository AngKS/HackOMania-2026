"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  useArticle,
  useRoundForArticle,
  useSources,
  useCommentsForArticle,
  useArticleBackSources,
  usePostComment,
  useUpvoteComment,
} from "@/lib/queries";
import {
  ArrowLeft,
  Clock,
  Lock,
  MessageSquare,
  ShieldQuestion,
  ThumbsUp,
  Send,
} from "lucide-react";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { useUser } from "@/lib/user-context";
import type { Comment } from "@/lib/schemas";

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function ArticleViewPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useUser();
  const articleId = params.id as string;

  const { data: article, isLoading: articleLoading } = useArticle(articleId);
  const { data: round } = useRoundForArticle(articleId);
  const { data: sources = [] } = useSources();
  const { data: fetchedComments = [] } = useCommentsForArticle(articleId);
  const { data: backSources = [] } = useArticleBackSources(articleId);
  const postComment = usePostComment();
  const upvoteComment = useUpvoteComment();

  const source = article
    ? sources.find((s: any) => s.source_id === article.source_id) ?? null
    : null;

  const [canVote, setCanVote] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  // Local comment state (merge fetched + local additions)
  const [localComments, setLocalComments] = useState<Comment[]>([]);
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setLocalComments(fetchedComments);
  }, [fetchedComments]);

  const comments = localComments;

  function handleUpvote(commentId: string) {
    if (upvotedIds.has(commentId)) return;
    setUpvotedIds((prev) => new Set(prev).add(commentId));
    setLocalComments((prev) =>
      prev.map((c) =>
        c.comment_id === commentId ? { ...c, upvotes: c.upvotes + 1 } : c
      )
    );
    upvoteComment.mutate({ articleId, commentId });
  }

  function handleSubmitComment() {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    const newComment: Comment = {
      comment_id: `local-${Date.now()}`,
      article_id: articleId,
      user_id: user.userId || "local-user",
      username: user.username || "you",
      content: trimmed,
      upvotes: 0,
      created_at: new Date().toISOString(),
    };
    setLocalComments((prev) => [newComment, ...prev]);
    setCommentText("");
    postComment.mutate(
      {
        articleId,
        userId: user.userId || "local-user",
        content: trimmed,
      },
      {
        onSettled: () => setIsSubmitting(false),
      }
    );
  }

  const isSettled = round?.status === "settled";

  const crediblePct =
    round && round.total_credits_staked > 0
      ? Math.round((round.credible_credits / round.total_credits_staked) * 100)
      : 50;

  useEffect(() => {
    if (!endRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setCanVote(true);
      },
      { threshold: 0.5 }
    );
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, []);

  if (articleLoading) {
    return (
      <div className="min-h-dvh bg-[#FAFAF9] flex items-center justify-center">
        <div className="h-8 w-8 border-2 border-[#C2724A] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-[#A8A29E]">
        Article not found
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FAFAF9] pb-28">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-[#E7E5E4] bg-[#FAFAF9]/80 backdrop-blur-xl px-4 py-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F1F1] hover:bg-[#E7E5E4] transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-[#292524]" />
        </button>
        <span className="text-sm font-semibold text-[#292524]">Article</span>
      </div>

      <article className="mx-auto max-w-2xl px-5 py-6 sm:px-8">
        {/* Topic + status row */}
        <div className="flex items-center gap-2 mb-4">
          <span className="px-2.5 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold tracking-wider text-[#C2724A] uppercase">
            {article.topic}
          </span>
          {round?.status === "open" && (
            <span className="px-2 py-0.5 rounded-md border border-[#C2724A]/30 font-credit text-[10px] font-semibold text-[#C2724A]">
              LIVE
            </span>
          )}
          {round && (
            <div className="ml-auto flex items-center gap-1 text-xs text-[#A8A29E]">
              <Clock className="h-3 w-3" />
              <span className="font-credit">
                {round.status === "open" ? (
                  <CountdownTimer closesAt={round.closes_at} />
                ) : (
                  "Settled"
                )}
              </span>
            </div>
          )}
        </div>

        {/* Headline */}
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-[#292524] mb-6">
          {article.headline}
        </h1>

        {/* Article text */}
        <div className="space-y-4 mb-8">
          {article.article_text.split("\n\n").map((paragraph: string, i: number) => (
            <p
              key={i}
              className="text-sm leading-relaxed text-[#292524]/85"
            >
              {paragraph}
            </p>
          ))}
        </div>

        {/* Scroll sentinel */}
        <div ref={endRef} className="h-1" />

        {/* Source hidden notice */}
        {!isSettled && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#E7E5E4] bg-[#F1F1F1]/50 px-4 py-3 mb-6">
            <ShieldQuestion className="h-4 w-4 text-[#C2724A] shrink-0" />
            <p className="text-xs text-[#78716C]">
              Source hidden until market closes
            </p>
          </div>
        )}

        {/* Back sources (shown after settlement) */}
        {isSettled && (
          <div className="mb-6 space-y-2">
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
              BACK SOURCES
            </p>
            <div className="flex flex-wrap gap-2">
              {backSources.map((s: any) => (
                <span
                  key={s.source_id || s.name}
                  className="px-3 py-1.5 rounded-lg bg-[#F1F1F1] text-xs text-[#78716C] font-medium"
                >
                  {s.name}
                </span>
              ))}
              {source && (
                <span className="px-3 py-1.5 rounded-lg bg-[#F1F1F1] text-xs text-[#78716C] font-medium">
                  {source.domain ?? source.name}
                </span>
              )}
              {backSources.length === 0 && !source && (
                <span className="text-xs text-[#A8A29E]">No back-sources found</span>
              )}
            </div>
          </div>
        )}

        {/* Community vote */}
        {round && (
          <div className="space-y-2 mb-4">
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
              COMMUNITY VOTE
            </p>
            <div className="flex rounded overflow-hidden bg-[#F1F1F1] h-7">
              <div
                className="flex items-center justify-center bg-[#C2724A] transition-all"
                style={{ width: `${crediblePct}%` }}
              >
                <span className="font-credit text-[11px] font-semibold text-white">
                  {crediblePct}% Credible
                </span>
              </div>
              <div className="flex items-center justify-center flex-1" />
            </div>
          </div>
        )}

        {/* Read prompt */}
        {!canVote && round?.status === "open" && (
          <p className="text-center text-xs text-[#A8A29E] mb-2">
            Ready to stake your verdict?
          </p>
        )}

        {/* Comments Section */}
        <div className="mt-8 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#78716C]" />
            <h2 className="text-sm font-bold text-[#292524]">Discussion</h2>
            {comments.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#F1F1F1] font-credit text-[11px] font-semibold text-[#78716C]">
                {comments.length}
              </span>
            )}
          </div>

          {/* Compose box */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white overflow-hidden">
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Share your analysis..."
              rows={3}
              className="w-full px-4 pt-3 pb-2 text-sm text-[#292524] placeholder:text-[#A8A29E] bg-transparent resize-none outline-none"
            />
            <div className="flex items-center justify-between px-3 pb-2.5">
              <span
                className={`font-credit text-[10px] ${
                  commentText.length > 280 ? "text-[#C2724A]" : "text-[#A8A29E]"
                }`}
              >
                {commentText.length}/280
              </span>
              <button
                onClick={handleSubmitComment}
                disabled={
                  !commentText.trim() ||
                  commentText.length > 280 ||
                  isSubmitting
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C2724A] text-white text-[12px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              >
                <Send className="h-3 w-3" />
                Post
              </button>
            </div>
          </div>

          {/* Comment list */}
          {comments.length === 0 ? (
            <p className="text-center text-xs text-[#A8A29E] py-6">
              No comments yet. Be the first to share your analysis.
            </p>
          ) : (
            <div className="space-y-3">
              {comments.map((comment: Comment) => {
                const hasUpvoted = upvotedIds.has(comment.comment_id);
                return (
                  <div
                    key={comment.comment_id}
                    className="rounded-xl border border-[#E7E5E4] bg-white p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#C2724A] to-[#B8935A] flex items-center justify-center shrink-0">
                          <span className="font-credit text-[9px] font-bold text-white">
                            {comment.username.slice(0, 2).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-[12px] font-semibold text-[#292524]">
                          {comment.username}
                        </span>
                      </div>
                      <span className="font-credit text-[10px] text-[#A8A29E]">
                        {timeAgo(comment.created_at)}
                      </span>
                    </div>

                    <p className="text-[13px] leading-relaxed text-[#292524]/85">
                      {comment.content}
                    </p>

                    <button
                      onClick={() => handleUpvote(comment.comment_id)}
                      className={`flex items-center gap-1.5 text-[11px] font-medium transition-colors ${
                        hasUpvoted
                          ? "text-[#C2724A]"
                          : "text-[#A8A29E] hover:text-[#78716C]"
                      }`}
                    >
                      <ThumbsUp
                        className={`h-3.5 w-3.5 ${
                          hasUpvoted ? "fill-[#C2724A]" : ""
                        }`}
                      />
                      <span className="font-credit">{comment.upvotes}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </article>

      {/* Fixed bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#E7E5E4] bg-[#FAFAF9]/90 backdrop-blur-xl px-5 py-4 safe-bottom">
        <div className="mx-auto max-w-2xl">
          {!round || round.status !== "open" ? (
            <div className="flex items-center justify-between rounded-xl bg-[#F1F1F1] border border-[#E7E5E4] px-4 h-12">
              <div className="flex items-center gap-2 text-[#78716C]">
                <Lock className="h-4 w-4" />
                <span className="text-sm font-medium">
                  {round ? "Market closed" : "No active round"}
                </span>
              </div>
              {round && (
                <div className="flex items-center gap-1.5">
                  <span className="font-credit text-sm font-bold text-[#0D9488]">
                    {crediblePct}% Credible
                  </span>
                  <span className="font-credit text-xs text-[#A8A29E]">
                    final
                  </span>
                </div>
              )}
            </div>
          ) : canVote ? (
            <button
              onClick={() => router.push(`/vote/${article.article_id}`)}
              className="flex w-full items-center justify-center gap-2 rounded-xl h-12 text-base font-bold text-white bg-[#C2724A] hover:bg-[#A85D3A] transition-all"
            >
              Place Your Stake
            </button>
          ) : (
            <button
              disabled
              className="flex w-full items-center justify-center gap-2 rounded-xl h-12 text-base font-medium text-[#A8A29E] bg-[#F1F1F1] cursor-not-allowed"
            >
              <Lock className="h-4 w-4" />
              Finish reading to unlock voting
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
