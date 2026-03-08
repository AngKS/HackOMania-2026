"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import {
  useArticle,
  useRoundForArticle,
  useSources,
  useCommentsForArticle,
  useArticleBackSources,
  usePostComment,
  useUpvoteComment,
  usePlaceVote,
  useUserVote,
} from "@/lib/queries";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Lock,
  MessageSquare,
  PartyPopper,
  ShieldQuestion,
  ThumbsUp,
  TrendingUp,
  Send,
  Users,
  XCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { useRoundStream } from "@/hooks/use-round-stream";
import { useUser } from "@/lib/user-context";
import { cn } from "@/lib/utils";
import { VOTE_CHOICE_CONFIG, type VoteChoice } from "@/lib/schemas";
import type { Comment } from "@/lib/schemas";

const LiveOddsChart = dynamic(
  () => import("@/components/charts/live-odds-chart").then((m) => m.LiveOddsChart),
  { ssr: false }
);

const STAKE_PRESETS = [10, 25, 50, 100];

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
  const { data: fetchedComments } = useCommentsForArticle(articleId);
  const { data: backSources = [] } = useArticleBackSources(articleId);
  const { data: existingVote } = useUserVote(round?.round_id, user.userId);
  const postComment = usePostComment();
  const upvoteComment = useUpvoteComment();
  const placeVote = usePlaceVote();

  const source = article
    ? sources.find((s: any) => s.source_id === article.source_id) ?? null
    : null;

  const endRef = useRef<HTMLDivElement>(null);

  const [localComments, setLocalComments] = useState<Comment[]>([]);
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Staking dialog state
  const [stakeOpen, setStakeOpen] = useState(false);
  const [choice, setChoice] = useState<VoteChoice | null>(null);
  const [stakeAmount, setStakeAmount] = useState("");
  const [stakeSubmitted, setStakeSubmitted] = useState(false);

  useEffect(() => {
    if (fetchedComments) setLocalComments(fetchedComments);
  }, [fetchedComments]);

  const hasVoted = !!existingVote || stakeSubmitted;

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

  const { dataPoints } = useRoundStream(
    round?.status === "open" ? round.round_id : undefined
  );

  const isSettled = round?.status === "settled";

  const crediblePct =
    round && round.total_credits_staked > 0
      ? Math.round((round.credible_credits / round.total_credits_staked) * 100)
      : 50;
  const notCrediblePct = 100 - crediblePct;

  // Staking calculations
  const stake = parseInt(stakeAmount) || 0;
  const isStakeValid = choice !== null && stake > 0 && stake <= user.credits;
  const choicePool = choice && round ? round.tallies[choice] + stake : 0;
  const totalPool = round ? round.total_credits_staked + stake : 0;
  const potentialPayout =
    choicePool > 0 ? Math.round((stake / choicePool) * totalPool) : 0;

  async function handleConfirmStake() {
    if (!choice || !round) return;
    try {
      await placeVote.mutateAsync({
        roundId: round.round_id,
        userId: user.userId,
        choice,
        creditsStaked: stake,
      });
      setStakeSubmitted(true);
    } catch (err) {
      console.error("Vote failed:", err);
    }
  }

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
    <div className="min-h-dvh bg-[#FAFAF9]">
      {/* ── Breadcrumb header ── */}
      <div className="sticky top-0 z-10 border-b border-[#E7E5E4] bg-[#FAFAF9]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-3 lg:px-10">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F1F1] hover:bg-[#E7E5E4] transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-[#292524]" />
          </button>
          <span className="text-sm font-semibold text-[#292524]">Article</span>
          <span className="text-sm text-[#A8A29E]">/</span>
          <span className="text-sm text-[#A8A29E] truncate max-w-xs lg:max-w-md">
            {article.headline}
          </span>
        </div>
      </div>

      {/* ── Main two-column layout ── */}
      <div className="mx-auto max-w-7xl px-6 py-8 lg:px-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
          {/* ── LEFT COLUMN: Article content ── */}
          <div className="min-w-0">
            {/* Topic + status badges */}
            <div className="flex flex-wrap items-center gap-2 mb-5">
              <span className="px-3 py-1 rounded-md bg-[#C2724A]/10 font-credit text-[11px] font-bold tracking-wider text-[#C2724A] uppercase">
                {article.topic}
              </span>
              {round?.status === "open" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#0D9488]/30 bg-[#0D9488]/5 font-credit text-[11px] font-semibold text-[#0D9488]">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0D9488] opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
                  </span>
                  LIVE
                </span>
              )}
              {isSettled && (
                <span className="px-2.5 py-1 rounded-md bg-[#78716C]/10 font-credit text-[11px] font-semibold text-[#78716C]">
                  SETTLED
                </span>
              )}
            </div>

            {/* Headline */}
            <h1 className="text-3xl lg:text-4xl font-bold leading-tight tracking-tight text-[#292524] mb-6">
              {article.headline}
            </h1>

            {/* Source hidden notice */}
            {!isSettled && (
              <div className="flex items-center gap-2.5 rounded-xl border border-[#E7E5E4] bg-[#F1F1F1]/50 px-4 py-3 mb-6">
                <ShieldQuestion className="h-4 w-4 text-[#C2724A] shrink-0" />
                <p className="text-xs text-[#78716C]">
                  Source hidden until market closes — evaluate the content on its own merits.
                </p>
              </div>
            )}

            {/* Back sources (shown after settlement) */}
            {isSettled && (
              <div className="mb-6 space-y-2">
                <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] uppercase">
                  Revealed Sources
                </p>
                <div className="flex flex-wrap gap-2">
                  {backSources.map((s: any) => (
                    <span
                      key={s.source_id || s.name}
                      className="px-3 py-1.5 rounded-lg bg-[#F1F1F1] text-xs text-[#78716C] font-medium border border-[#E7E5E4]"
                    >
                      {s.name}
                    </span>
                  ))}
                  {source && (
                    <span className="px-3 py-1.5 rounded-lg bg-[#0D9488]/10 text-xs text-[#0D9488] font-semibold border border-[#0D9488]/20">
                      {source.domain ?? source.name}
                    </span>
                  )}
                  {backSources.length === 0 && !source && (
                    <span className="text-xs text-[#A8A29E]">No back-sources found</span>
                  )}
                </div>
              </div>
            )}

            {/* Article body */}
            <div className="space-y-5 mb-8">
              {article.article_text.split("\n\n").map((paragraph: string, i: number) => (
                <p
                  key={i}
                  className="text-[15px] leading-[1.75] text-[#292524]/90"
                >
                  {paragraph}
                </p>
              ))}
            </div>

            {/* Scroll sentinel */}
            <div ref={endRef} className="h-1" />

            {/* ── Discussion section ── */}
            <div className="border-t border-[#E7E5E4] pt-8 mt-4 space-y-5">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-[#78716C]" />
                <h2 className="text-base font-bold text-[#292524]">Discussion</h2>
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
                    className={cn(
                      "font-credit text-[10px]",
                      commentText.length > 280 ? "text-[#C2724A]" : "text-[#A8A29E]"
                    )}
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
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#C2724A] text-white text-[12px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
                  >
                    <Send className="h-3 w-3" />
                    Post
                  </button>
                </div>
              </div>

              {/* Comment list */}
              {comments.length === 0 ? (
                <p className="text-center text-sm text-[#A8A29E] py-8">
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
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#C2724A] to-[#B8935A] flex items-center justify-center shrink-0">
                              <span className="font-credit text-[10px] font-bold text-white">
                                {comment.username.slice(0, 2).toUpperCase()}
                              </span>
                            </div>
                            <span className="text-[13px] font-semibold text-[#292524]">
                              {comment.username}
                            </span>
                          </div>
                          <span className="font-credit text-[11px] text-[#A8A29E]">
                            {timeAgo(comment.created_at)}
                          </span>
                        </div>

                        <p className="text-sm leading-relaxed text-[#292524]/85">
                          {comment.content}
                        </p>

                        <button
                          onClick={() => handleUpvote(comment.comment_id)}
                          className={cn(
                            "flex items-center gap-1.5 text-[11px] font-medium transition-colors",
                            hasUpvoted
                              ? "text-[#C2724A]"
                              : "text-[#A8A29E] hover:text-[#78716C]"
                          )}
                        >
                          <ThumbsUp
                            className={cn(
                              "h-3.5 w-3.5",
                              hasUpvoted && "fill-[#C2724A]"
                            )}
                          />
                          <span className="font-credit">{comment.upvotes}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT COLUMN: Market sidebar (sticky) ── */}
          <aside className="lg:sticky lg:top-20 lg:self-start space-y-4">
            {/* Market status card */}
            <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-[0_4px_24px_rgba(41,37,36,0.04)] overflow-hidden">
              {/* Card header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E7E5E4] bg-[#FAFAF9]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
                  Market Status
                </span>
                {round?.status === "open" ? (
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#C2724A]" />
                    <span className="font-credit text-sm font-bold text-[#C2724A] tabular-nums">
                      <CountdownTimer closesAt={round.closes_at} />
                    </span>
                  </div>
                ) : round ? (
                  <span className="text-[11px] font-semibold text-[#78716C]">
                    {round.status === "settled" ? "Settled" : "Closed"}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#A8A29E]">No round</span>
                )}
              </div>

              {/* Community vote bar */}
              {round && (
                <div className="px-5 py-4 space-y-3">
                  <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] uppercase">
                    Community Vote
                  </p>
                  <div className="flex rounded-lg overflow-hidden bg-[#F1F1F1] h-9">
                    <div
                      className="flex items-center justify-center bg-[#0D9488] transition-all duration-500"
                      style={{ width: `${crediblePct}%` }}
                    >
                      {crediblePct >= 20 && (
                        <span className="font-credit text-[11px] font-semibold text-white">
                          {crediblePct}%
                        </span>
                      )}
                    </div>
                    <div
                      className="flex items-center justify-center bg-[#C2724A] transition-all duration-500"
                      style={{ width: `${notCrediblePct}%` }}
                    >
                      {notCrediblePct >= 20 && (
                        <span className="font-credit text-[11px] font-semibold text-white">
                          {notCrediblePct}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-[#0D9488] font-medium">
                      <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                      Credible
                    </span>
                    <span className="flex items-center gap-1.5 text-[#C2724A] font-medium">
                      Not Credible
                      <span className="w-2 h-2 rounded-full bg-[#C2724A]" />
                    </span>
                  </div>
                </div>
              )}

              {/* Market Momentum chart */}
              {round?.status === "open" && (
                <div className="px-5 pb-2">
                  <LiveOddsChart data={dataPoints} />
                </div>
              )}

              {/* Stats grid */}
              {round && (
                <div className="grid grid-cols-2 gap-px bg-[#E7E5E4] border-t border-[#E7E5E4]">
                  <div className="bg-white px-5 py-3.5">
                    <p className="font-credit text-[10px] text-[#A8A29E] mb-1">Total Staked</p>
                    <div className="flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-[#C2724A]" />
                      <span className="font-credit text-lg font-bold text-[#292524]">
                        {round.total_credits_staked.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="bg-white px-5 py-3.5">
                    <p className="font-credit text-[10px] text-[#A8A29E] mb-1">Participants</p>
                    <div className="flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-[#78716C]" />
                      <span className="font-credit text-lg font-bold text-[#292524]">
                        {(round.tallies
                          ? Object.values(round.tallies).reduce(
                              (s: number, v: number) => s + (v > 0 ? 1 : 0),
                              0
                            )
                          : 0) || "—"}
                      </span>
                    </div>
                  </div>
                  <div className="bg-white px-5 py-3.5">
                    <p className="font-credit text-[10px] text-[#A8A29E] mb-1">Credible Pool</p>
                    <span className="font-credit text-sm font-bold text-[#0D9488]">
                      {round.credible_credits.toLocaleString()}
                    </span>
                  </div>
                  <div className="bg-white px-5 py-3.5">
                    <p className="font-credit text-[10px] text-[#A8A29E] mb-1">Not Credible Pool</p>
                    <span className="font-credit text-sm font-bold text-[#C2724A]">
                      {round.not_credible_credits.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* CTA */}
              <div className="px-5 py-4 border-t border-[#E7E5E4]">
                {!round || round.status !== "open" ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-[#F1F1F1] border border-[#E7E5E4] h-12 text-[#78716C]">
                    <Lock className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {round ? "Market closed" : "No active round"}
                    </span>
                  </div>
                ) : hasVoted ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-[#0D9488]/10 border border-[#0D9488]/20 h-12 text-[#0D9488]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-sm font-semibold">
                      Stake placed
                      {existingVote && ` — ${existingVote.credits_staked} credits on ${VOTE_CHOICE_CONFIG[existingVote.vote_choice as VoteChoice]?.label ?? existingVote.vote_choice}`}
                    </span>
                  </div>
                ) : (
                  <button
                    onClick={() => router.push(`/vote?article=${articleId}`)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl h-12 text-base font-bold text-white bg-[#C2724A] hover:bg-[#A85D3A] transition-all shadow-sm"
                  >
                    <TrendingUp className="h-4 w-4" />
                    Place Your Stake
                  </button>
                )}
              </div>
            </div>

            {/* Source info card (after settlement) */}
            {isSettled && source && (
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-3 shadow-[0_4px_24px_rgba(41,37,36,0.04)]">
                <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] uppercase">
                  Source Revealed
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#F1F1F1] border border-[#E7E5E4] flex items-center justify-center">
                    <span className="font-credit text-xs font-bold text-[#78716C]">
                      {(source.name ?? "?").slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#292524]">{source.name}</p>
                    <p className="text-xs text-[#A8A29E]">{source.domain}</p>
                  </div>
                </div>
                {source.community_credibility_pct != null && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E7E5E4]">
                    <span className="text-[#78716C]">Community credibility</span>
                    <span className="font-credit font-bold text-[#0D9488]">
                      {source.community_credibility_pct}%
                    </span>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* ── Staking Dialog ── */}
      <Dialog open={stakeOpen} onOpenChange={setStakeOpen}>
        <DialogContent className="sm:max-w-md gap-0 p-0 overflow-hidden">
          {hasVoted ? (
            /* ── Success state ── */
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#0D9488]/15">
                <PartyPopper className="h-8 w-8 text-[#0D9488]" />
              </div>
              <h3 className="text-lg font-bold text-[#292524] mb-1">Stake Placed!</h3>
              <p className="text-sm text-[#78716C] mb-1">
                {existingVote
                  ? `You staked ${existingVote.credits_staked} credits on ${VOTE_CHOICE_CONFIG[existingVote.vote_choice as VoteChoice]?.label ?? existingVote.vote_choice}`
                  : `You staked ${stake} credits on ${choice ? VOTE_CHOICE_CONFIG[choice].label : ""}`}
              </p>
              {potentialPayout > 0 && !existingVote && (
                <p className="text-xs text-[#78716C]">
                  Potential payout: <span className="font-credit font-semibold text-[#0D9488]">+{potentialPayout}</span>
                </p>
              )}
              <button
                onClick={() => setStakeOpen(false)}
                className="mt-6 px-6 py-2.5 rounded-xl bg-[#C2724A] text-white text-sm font-semibold hover:bg-[#A85D3A] transition-colors"
              >
                Done
              </button>
            </div>
          ) : (
            /* ── Staking form ── */
            <>
              <DialogHeader className="px-5 pt-5 pb-3">
                <DialogTitle className="text-base font-bold text-[#292524]">
                  Place Your Stake
                </DialogTitle>
                {round && (
                  <div className="flex items-center gap-3 mt-1 text-xs text-[#A8A29E]">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <CountdownTimer closesAt={round.closes_at} className="text-xs text-[#A8A29E]" />
                    </span>
                    <span className="flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" />
                      {round.total_credits_staked.toLocaleString()} staked
                    </span>
                  </div>
                )}
              </DialogHeader>

              <div className="px-5 pb-5 space-y-4">
                {/* Market momentum chart */}
                <LiveOddsChart data={dataPoints} />

                {/* Verdict selection */}
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#292524]">Your Verdict</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(VOTE_CHOICE_CONFIG) as VoteChoice[]).map((vc) => {
                      const config = VOTE_CHOICE_CONFIG[vc];
                      const Icon = vc === "credible" ? CheckCircle2 : XCircle;
                      const total = round
                        ? Object.values(round.tallies).reduce((s: number, v: number) => s + v, 0)
                        : 0;
                      const pct = total > 0 && round ? Math.round((round.tallies[vc] / total) * 100) : 0;
                      const isSelected = choice === vc;

                      return (
                        <button
                          key={vc}
                          type="button"
                          onClick={() => setChoice(vc)}
                          className={cn(
                            "flex flex-col items-center gap-1.5 rounded-xl border-2 p-3.5 transition-all",
                            isSelected
                              ? vc === "credible"
                                ? "border-[#0D9488] bg-[#0D9488]/10"
                                : "border-[#C2724A] bg-[#C2724A]/10"
                              : "border-[#E7E5E4] bg-white hover:bg-[#FAFAF9]"
                          )}
                        >
                          <Icon
                            className={cn(
                              "h-5 w-5",
                              isSelected
                                ? vc === "credible" ? "text-[#0D9488]" : "text-[#C2724A]"
                                : "text-[#A8A29E]"
                            )}
                          />
                          <span className="text-sm font-semibold text-[#292524]">{config.label}</span>
                          <span className={cn(
                            "font-credit text-[11px]",
                            isSelected
                              ? vc === "credible" ? "text-[#0D9488]" : "text-[#C2724A]"
                              : "text-[#A8A29E]"
                          )}>
                            {pct}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Stake amount */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#292524]">Stake Amount</p>
                    <span className="text-xs text-[#A8A29E]">
                      Balance: <span className="font-credit font-semibold text-[#292524]">{user.credits}</span>
                    </span>
                  </div>
                  <div className="relative">
                    <Coins className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C2724A]" />
                    <Input
                      type="number"
                      min={1}
                      max={user.credits}
                      value={stakeAmount}
                      onChange={(e) => setStakeAmount(e.target.value)}
                      placeholder="Enter credits"
                      className="pl-9 h-11 font-credit text-base bg-white border-[#E7E5E4]"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    {STAKE_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setStakeAmount(String(amt))}
                        className={cn(
                          "flex-1 rounded-lg border py-1.5 text-xs font-credit font-medium transition-all",
                          stake === amt
                            ? "border-[#C2724A] bg-[#C2724A]/10 text-[#C2724A]"
                            : "border-[#E7E5E4] bg-white text-[#78716C] hover:text-[#292524]"
                        )}
                      >
                        {amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setStakeAmount(String(user.credits))}
                      className={cn(
                        "flex-1 rounded-lg border py-1.5 text-xs font-semibold transition-all",
                        stake === user.credits
                          ? "border-[#C2724A] bg-[#C2724A]/10 text-[#C2724A]"
                          : "border-[#E7E5E4] bg-white text-[#78716C] hover:text-[#292524]"
                      )}
                    >
                      ALL IN
                    </button>
                  </div>
                </div>

                {/* Payout preview */}
                {isStakeValid && choice && (
                  <div className="rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#78716C]">Your verdict</span>
                      <span className={cn("font-semibold", choice === "credible" ? "text-[#0D9488]" : "text-[#C2724A]")}>
                        {VOTE_CHOICE_CONFIG[choice].label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#78716C]">You stake</span>
                      <span className="font-credit font-semibold text-[#292524]">{stake}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#78716C]">Potential payout</span>
                      <span className="font-credit font-semibold text-[#0D9488]">+{potentialPayout}</span>
                    </div>
                  </div>
                )}

                {/* Confirm button */}
                <button
                  onClick={handleConfirmStake}
                  disabled={!isStakeValid || placeVote.isPending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl h-11 text-sm font-bold text-white bg-[#C2724A] hover:bg-[#A85D3A] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  {placeVote.isPending ? "Placing..." : "Confirm Stake"}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
