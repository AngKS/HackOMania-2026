"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { OddsBar } from "@/components/shared/odds-bar";
import { CreditDisplay } from "@/components/shared/credit-display";
import { TopicChip } from "@/components/shared/topic-chip";
import { useArticle, useRoundForArticle, usePlaceVote, useUserVote } from "@/lib/queries";
import { VOTE_CHOICE_CONFIG, type VoteChoice } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { useRoundStream } from "@/hooks/use-round-stream";
import dynamic from "next/dynamic";

const LiveOddsChart = dynamic(
  () => import("@/components/charts/live-odds-chart").then((m) => ({ default: m.LiveOddsChart })),
  { ssr: false }
);
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  Coins,
  PartyPopper,
} from "lucide-react";
import { useUser } from "@/lib/user-context";

const PRESETS = [10, 25, 50, 100];

const VOTE_ICONS: Record<VoteChoice, typeof CheckCircle2> = {
  credible: CheckCircle2,
  not_credible: XCircle,
};

export default function VoteByIdPage() {
  const { user } = useUser();
  const params = useParams();
  const router = useRouter();
  const articleId = params.id as string;

  const { data: article, isLoading: articleLoading } = useArticle(articleId);
  const { data: round } = useRoundForArticle(articleId);
  const { data: existingVote } = useUserVote(round?.round_id);
  const placeVote = usePlaceVote();
  const { dataPoints } = useRoundStream(round?.status === "open" ? round?.round_id : undefined);

  const [choice, setChoice] = useState<VoteChoice | null>(null);
  const [stakeAmount, setStakeAmount] = useState<string>("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // No longer auto-redirect — the UI now shows a "round closed" message instead

  // Already voted
  useEffect(() => {
    if (existingVote) {
      setSubmitted(true);
    }
  }, [existingVote]);

  if (articleLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-8 w-8 border-2 border-[#C2724A] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-muted-foreground">
        Article not found
      </div>
    );
  }

  if (!round) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center gap-4">
        <p className="text-muted-foreground">No active staking round for this article.</p>
        <Button variant="outline" onClick={() => router.push("/articles")}>
          Back to Articles
        </Button>
      </div>
    );
  }

  if (round.status !== "open" && !submitted) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center gap-4">
        <p className="text-muted-foreground">This staking round has closed.</p>
        <Button variant="outline" onClick={() => router.push("/articles")}>
          Back to Articles
        </Button>
      </div>
    );
  }

  const stake = parseInt(stakeAmount) || 0;
  const isValid = choice !== null && stake > 0 && stake <= user.credits;

  const choicePool = choice ? round.tallies[choice] + stake : 0;
  const totalPool = round.total_credits_staked + stake;
  const potentialPayout =
    choicePool > 0 ? Math.round((stake / choicePool) * totalPool) : 0;

  const choiceConfig = choice ? VOTE_CHOICE_CONFIG[choice] : null;

  const handleConfirm = async () => {
    setShowConfirm(false);
    if (!choice) return;
    try {
      await placeVote.mutateAsync({
        roundId: round.round_id,
        userId: user.userId,
        choice,
        creditsStaked: stake,
      });
      setSubmitted(true);
    } catch (err) {
      console.error("Vote failed:", err);
    }
  };

  if (submitted) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/20">
          <PartyPopper className="h-10 w-10 text-primary" />
        </div>
        <h1 className="font-headline text-2xl font-bold mb-2">
          Stake Placed!
        </h1>
        <p className="text-sm text-muted-foreground mb-1">
          {existingVote
            ? `You staked ${existingVote.credits_staked} credits`
            : `You staked ${stake} credits on ${choiceConfig?.label ?? choice}`}
        </p>
        <p className="text-xs text-muted-foreground mb-8">
          {!existingVote && potentialPayout > 0 && (
            <>Potential payout: <span className="font-credit text-credible">+{potentialPayout}</span></>
          )}
        </p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => router.push("/")}>
            Back to Home
          </Button>
          <Button onClick={() => router.push("/results")}>
            View Results
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background pb-6">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/80 backdrop-blur-xl px-4 py-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-muted hover:bg-surface-elevated transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold">Place Your Stake</span>
      </div>

      <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
        {/* Article summary */}
        <div className="space-y-2">
          <TopicChip topic={article.topic} />
          <h2 className="font-headline text-lg font-bold leading-snug line-clamp-2">
            {article.headline}
          </h2>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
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

        {/* Live market momentum chart */}
        <LiveOddsChart data={dataPoints} />

        {/* Vote selection */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Your Verdict</h3>
          <div className="grid grid-cols-2 gap-3">
            {(Object.keys(VOTE_CHOICE_CONFIG) as VoteChoice[]).map((vc) => {
              const config = VOTE_CHOICE_CONFIG[vc];
              const Icon = VOTE_ICONS[vc];
              const total = Object.values(round.tallies).reduce((s, v) => s + v, 0);
              const pct = total > 0 ? Math.round((round.tallies[vc] / total) * 100) : 0;
              const isSelected = choice === vc;

              return (
                <button
                  key={vc}
                  type="button"
                  onClick={() => setChoice(vc)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-xl border-2 p-5 transition-all",
                    isSelected
                      ? cn(config.borderColor, config.bgColor)
                      : "border-border bg-card hover:bg-surface-elevated"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-7 w-7",
                      isSelected ? config.color : "text-muted-foreground"
                    )}
                  />
                  <span className="text-sm font-semibold">{config.label}</span>
                  <span
                    className={cn(
                      "font-credit text-xs",
                      isSelected ? config.color : "text-muted-foreground"
                    )}
                  >
                    {pct}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stake input */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Stake Amount</h3>
            <span className="text-xs text-muted-foreground">
              Balance: <CreditDisplay amount={user.credits} size="sm" />
            </span>
          </div>

          <div className="relative">
            <Coins className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
            <Input
              type="number"
              min={1}
              max={user.credits}
              value={stakeAmount}
              onChange={(e) => setStakeAmount(e.target.value)}
              placeholder="Enter credits"
              className="pl-9 h-12 font-credit text-lg bg-card"
            />
          </div>

          <div className="flex gap-2">
            {PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setStakeAmount(String(amt))}
                className={cn(
                  "flex-1 rounded-lg border py-2 text-xs font-credit font-medium transition-all",
                  stake === amt
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {amt}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setStakeAmount(String(user.credits))}
              className={cn(
                "flex-1 rounded-lg border py-2 text-xs font-semibold transition-all",
                stake === user.credits
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              ALL IN
            </button>
          </div>
        </div>

        {/* Payout preview */}
        {isValid && choiceConfig && (
          <div className="rounded-xl border border-border bg-muted/50 p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Your verdict</span>
              <span className={cn("font-semibold", choiceConfig.color)}>
                {choiceConfig.label}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">You stake</span>
              <CreditDisplay amount={stake} />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Potential payout</span>
              <span className="font-credit text-credible font-semibold">
                +{potentialPayout}
              </span>
            </div>
          </div>
        )}

        {/* Confirm button */}
        <Button
          onClick={() => setShowConfirm(true)}
          disabled={!isValid || placeVote.isPending}
          className="w-full h-12 text-base font-semibold"
          size="lg"
        >
          {placeVote.isPending ? "Placing..." : "Confirm Stake"}
        </Button>
      </div>

      {/* Confirmation dialog */}
      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-headline">
              Confirm Your Stake
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Verdict</span>
              <span className={cn("font-semibold", choiceConfig?.color)}>
                {choiceConfig?.label}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Stake</span>
              <CreditDisplay amount={stake} />
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Potential payout</span>
              <span className="font-credit text-credible">
                +{potentialPayout}
              </span>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowConfirm(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button onClick={handleConfirm} className="flex-1 font-semibold">
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
