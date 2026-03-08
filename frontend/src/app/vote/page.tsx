"use client";

import {
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import gsap from "gsap";
import {
  Area,
  AreaChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  XAxis,
} from "recharts";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Clock,
  Coins,
  Flame,
  Globe,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Scale,
  ShieldCheck,
  ShieldX,
  ThumbsUp,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";
import {
  useArticle,
  useArticleBackSources,
  useArticles,
  useCommentsForArticle,
  useActiveRounds,
  usePlaceVote,
  useRoundForArticle,
  useRoundVotesDetailed,
  useSources,
  useUserVote,
} from "@/lib/queries";
import {
  TOPIC_LABELS,
  type Comment,
  type OddsDataPoint,
  type RoundVoteDetail,
} from "@/lib/schemas";
import { useRoundStream } from "@/hooks/use-round-stream";
import { useUser } from "@/lib/user-context";

type Phase = "article" | "sources" | "sourceDetail" | "voting";

type BackSourceRecord = {
  source_id?: string;
  name?: string;
  source_name?: string;
  domain?: string;
  logo_url?: string | null;
  is_credible?: boolean;
  community_credibility_pct?: number | null;
  total_rounds?: number;
  correctly_voted_rounds?: number;
  total_articles?: number;
  citation?: string | null;
};

type SourceCatalogRecord = {
  source_id?: string;
  name?: string;
  domain?: string;
  logo_url?: string | null;
  is_credible?: boolean;
  community_credibility_pct?: number | null;
  total_rounds?: number;
  correctly_voted_rounds?: number;
  total_articles?: number;
  founded?: string | null;
  type?: string | null;
};

type ExistingVoteRecord = {
  vote_choice?: "credible" | "not_credible";
  credits_staked?: number;
} | null;

type SourceInfo = {
  sourceId: string;
  name: string;
  label: string;
  domain: string;
  logoUrl: string | null;
  type: string;
  founded: string;
  articleCount: number;
  isCredible: boolean;
  credScore: number;
  credChange: string;
  factChecks: number;
  credChart: { month: string; score: number }[];
  radarValues: number[][];
  citation: string;
};

type CommentWithAge = Comment & {
  daysAgo: number;
};

const RADAR_CONFIGS = [
  { title: "Editorial Quality", color: "#0D9488", axes: ["Accuracy", "Attribution", "Balance", "Corrections", "Independence", "Methodology"] },
  { title: "Content Integrity", color: "#6366F1", axes: ["Headlines", "Citations", "Expert Quotes", "Primary Sources", "Depth", "Originality"] },
  { title: "Trust Signals", color: "#F59E0B", axes: ["Reader Trust", "Peer Citations", "Awards", "Transparency", "Disclosure", "Track Record"] },
  { title: "Digital Presence", color: "#EC4899", axes: ["Social Reach", "Domain Auth", "Cross-Refs", "Archive", "Frequency", "Accessibility"] },
] as const;

const QUICK_STAKE_AMOUNTS = [10, 25, 50, 100, 250] as const;

function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[28px] border border-[#E7E5E4] bg-white/92 backdrop-blur-sm shadow-[0_18px_60px_rgba(41,37,36,0.08)] ${className}`}
    >
      {children}
    </div>
  );
}

function generateCredChart(score: number, seed: number): { month: string; score: number }[] {
  const months = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar 1", "Mar 7"];
  const variance = Math.min(score * 0.15, 15);
  return months.map((month, index) => {
    const hash = ((seed * 31 + index * 17) % 100) / 100;
    const offset = (hash - 0.5) * 8;
    const trend = (variance * 2 * index) / (months.length - 1) - variance;
    return {
      month,
      score: Math.max(5, Math.min(95, Math.round(score + trend + offset))),
    };
  });
}

function generateRadarValues(score: number, seed: number): number[][] {
  return RADAR_CONFIGS.map((_, chartIdx) =>
    Array.from({ length: 6 }, (_, axisIdx) => {
      const hash = ((seed * 37 + chartIdx * 53 + axisIdx * 11) % 100) / 100;
      return Math.max(5, Math.min(95, Math.round(score + (hash - 0.5) * 40)));
    })
  );
}

function buildSourceInfo(
  backSource: BackSourceRecord,
  matchedSource: SourceCatalogRecord | undefined,
  index: number
): SourceInfo {
  const credScore = matchedSource?.community_credibility_pct ?? backSource.community_credibility_pct ?? 50;
  const isCredible = matchedSource?.is_credible ?? backSource.is_credible ?? credScore >= 50;
  const name =
    backSource.name ||
    backSource.source_name ||
    matchedSource?.name ||
    backSource.domain ||
    `Source ${index + 1}`;
  const words = name.split(/\s+/);
  const label = words.length >= 2 ? `${words[0]}\n${words.slice(1).join(" ")}` : name;
  const seed = name.split("").reduce((sum, character) => sum + character.charCodeAt(0), 0);

  return {
    sourceId: matchedSource?.source_id ?? backSource.source_id ?? `back-source-${index}`,
    name,
    label,
    domain: backSource.domain || matchedSource?.domain || "unknown",
    logoUrl: backSource.logo_url ?? matchedSource?.logo_url ?? null,
    type: matchedSource?.type || "Referenced outlet",
    founded: matchedSource?.founded || "Unknown",
    articleCount: matchedSource?.total_articles ?? backSource.total_articles ?? 0,
    isCredible,
    credScore: Math.round(credScore),
    credChange:
      credScore >= 60
        ? `+${Math.round(credScore * 0.08)}%`
        : `-${Math.round((100 - credScore) * 0.06)}%`,
    factChecks:
      matchedSource?.total_rounds ??
      backSource.total_rounds ??
      backSource.correctly_voted_rounds ??
      0,
    credChart: generateCredChart(credScore, seed),
    radarValues: generateRadarValues(credScore, seed),
    citation: backSource.citation ?? "",
  };
}

function buildOddsFromVotes(votes: RoundVoteDetail[]): OddsDataPoint[] {
  let credible = 0;
  let notCredible = 0;
  const points: OddsDataPoint[] = [];

  const orderedVotes = [...votes].sort(
    (left, right) => new Date(left.voted_at).getTime() - new Date(right.voted_at).getTime()
  );

  for (const vote of orderedVotes) {
    if (vote.vote_choice === "credible") {
      credible += vote.credits_staked;
    } else {
      notCredible += vote.credits_staked;
    }

    const total = credible + notCredible;
    points.push({
      timestamp: new Date(vote.voted_at).getTime(),
      timeLabel: new Date(vote.voted_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      credible_credits: credible,
      not_credible_credits: notCredible,
      credible_pct: total > 0 ? Math.round((credible / total) * 100) : 50,
      not_credible_pct: total > 0 ? Math.round((notCredible / total) * 100) : 50,
    });
  }

  return points;
}

function buildFallbackMomentum(crediblePct: number, totalCredits: number): OddsDataPoint[] {
  const safePct = Math.min(94, Math.max(6, crediblePct || 50));
  const total = Math.max(totalCredits, 100);
  const checkpoints = [
    Math.max(5, safePct - 12),
    Math.max(5, safePct - 6),
    safePct,
    Math.min(95, safePct + 3),
  ];

  return checkpoints.map((pct, index) => {
    const credibleCredits = Math.round((total * pct) / 100);
    const notCredibleCredits = Math.max(total - credibleCredits, 0);
    return {
      timestamp: index,
      timeLabel: ["Open", "Mid", "Late", "Now"][index] ?? `T${index}`,
      credible_credits: credibleCredits,
      not_credible_credits: notCredibleCredits,
      credible_pct: pct,
      not_credible_pct: 100 - pct,
    };
  });
}

function getInitials(name?: string) {
  if (!name) return "--";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function truncateText(value: string, max: number) {
  if (value.length <= max) return value;
  return `${value.slice(0, max).trimEnd()}...`;
}

function formatCompactCredits(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function timeAgo(dateString: string, referenceMs: number) {
  const minutes = Math.floor((referenceMs - new Date(dateString).getTime()) / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

function useCountdown(target: string) {
  const [text, setText] = useState("");

  useEffect(() => {
    const tick = () => {
      const delta = new Date(target).getTime() - Date.now();
      if (delta <= 0) {
        setText("Closed");
        return;
      }

      setText(
        `${Math.floor(delta / 3600000)}h ${Math.floor((delta % 3600000) / 60000)}m remaining`
      );
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);

  return text;
}

function MomentumCard({
  data,
  credPct,
  totalCredits,
  live,
  compact = false,
  title = "Market Momentum",
}: {
  data: OddsDataPoint[];
  credPct: number;
  totalCredits: number;
  live: boolean;
  compact?: boolean;
  title?: string;
}) {
  const gradientId = useId().replace(/:/g, "");
  const firstPoint = data[0] ?? null;
  const lastPoint = data[data.length - 1] ?? null;
  const delta = firstPoint && lastPoint ? lastPoint.credible_pct - firstPoint.credible_pct : 0;
  const directionLabel =
    delta > 3 ? "Credible side accelerating" : delta < -3 ? "Skeptical side accelerating" : "Momentum holding steady";

  return (
    <Panel className={compact ? "p-4" : "p-5"}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[#292524]">
            <TrendingUp className={compact ? "h-4 w-4 text-[#C2724A]" : "h-5 w-5 text-[#C2724A]"} />
            <h3 className={compact ? "text-sm font-semibold" : "text-base font-bold"}>{title}</h3>
          </div>
          <p className="mt-1 text-xs text-[#A8A29E]">{directionLabel}</p>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <span className="text-[11px] font-semibold text-[#0D9488]">Credible {credPct}%</span>
            {live ? <span className="h-2 w-2 rounded-full bg-[#0D9488] shadow-[0_0_0_4px_rgba(13,148,136,0.12)]" /> : null}
          </div>
          <p className="mt-1 font-credit text-[11px] text-[#78716C]">
            {formatCompactCredits(totalCredits)} credits pooled
          </p>
        </div>
      </div>

      <div className={compact ? "mt-4 h-28" : "mt-5 h-44"}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.35} />
                <stop offset="70%" stopColor="#14B8A6" stopOpacity={0.08} />
                <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="timeLabel"
              tickLine={false}
              axisLine={false}
              tick={compact ? false : { fill: "#A8A29E", fontSize: 10 }}
            />
            <Area
              type="monotone"
              dataKey="credible_pct"
              stroke="#0D9488"
              strokeWidth={3}
              fill={`url(#${gradientId})`}
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className={`mt-4 grid gap-3 ${compact ? "grid-cols-2" : "grid-cols-3"}`}>
        <div className="rounded-2xl bg-[#FAFAF9] px-3 py-2.5">
          <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">SHIFT</p>
          <p className={`mt-1 text-sm font-semibold ${delta >= 0 ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
            {delta >= 0 ? "+" : ""}
            {delta} pts
          </p>
        </div>
        <div className="rounded-2xl bg-[#FAFAF9] px-3 py-2.5">
          <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">CREDIBLE</p>
          <p className="mt-1 text-sm font-semibold text-[#292524]">{credPct}%</p>
        </div>
        {!compact ? (
          <div className="rounded-2xl bg-[#FAFAF9] px-3 py-2.5">
            <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">SKEPTICAL</p>
            <p className="mt-1 text-sm font-semibold text-[#292524]">{100 - credPct}%</p>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

function SourceListCard({
  sources,
  activeSourceId,
  title,
  onSelect,
  compact = false,
}: {
  sources: SourceInfo[];
  activeSourceId?: string | null;
  title: string;
  onSelect?: (index: number) => void;
  compact?: boolean;
}) {
  return (
    <Panel className={compact ? "p-4" : "p-5"}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className={compact ? "text-sm font-semibold text-[#292524]" : "text-base font-bold text-[#292524]"}>
            {title}
          </h3>
          <p className="mt-1 text-xs text-[#A8A29E]">
            Revealed references used in the article&apos;s evidence chain.
          </p>
        </div>
        <div className="rounded-full bg-[#F5F5F4] px-3 py-1 font-credit text-[11px] font-semibold text-[#78716C]">
          {sources.length}
        </div>
      </div>

      {sources.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[#D6D3D1] bg-[#FAFAF9] px-4 py-6 text-center text-sm text-[#A8A29E]">
          No cited sources available for this article yet.
        </div>
      ) : (
        <div className={`mt-4 space-y-${compact ? "2.5" : "3"}`}>
          {sources.map((source, index) => {
            const isActive = activeSourceId === source.sourceId;
            const content = (
              <div
                className={`w-full rounded-2xl border px-4 py-3 text-left transition-all ${
                  isActive
                    ? "border-[#C2724A] bg-[#FFF8F3] shadow-[0_8px_24px_rgba(194,114,74,0.15)]"
                    : "border-[#E7E5E4] bg-[#FAFAF9] hover:border-[#D6D3D1] hover:bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                      source.isCredible ? "bg-[#0D9488]/10 text-[#0D9488]" : "bg-[#C2724A]/10 text-[#C2724A]"
                    }`}
                  >
                    <span className="text-xs font-bold">{getInitials(source.name)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[#292524]">{source.name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 font-credit text-[10px] font-semibold ${
                          source.isCredible
                            ? "bg-[#0D9488]/10 text-[#0D9488]"
                            : "bg-[#C2724A]/10 text-[#C2724A]"
                        }`}
                      >
                        {source.credScore}%
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#78716C]">{source.domain}</p>
                    {source.citation ? (
                      <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                        &quot;{truncateText(source.citation, compact ? 76 : 120)}&quot;
                      </p>
                    ) : (
                      <p className="mt-2 text-xs leading-relaxed text-[#A8A29E]">
                        No direct citation excerpt captured in the dataset.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );

            if (!onSelect) {
              return <div key={source.sourceId}>{content}</div>;
            }

            return (
              <button key={source.sourceId} onClick={() => onSelect(index)} className="block w-full">
                {content}
              </button>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function VotePageInner() {
  const { user } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const articleIdParam = searchParams.get("article");

  const { data: specificArticle } = useArticle(articleIdParam ?? undefined);
  const { data: articles = [] } = useArticles();
  const { data: specificRound } = useRoundForArticle(articleIdParam ?? undefined);
  const { data: activeRounds = [] } = useActiveRounds();
  const { data: comments = [] } = useCommentsForArticle(specificArticle?.article_id ?? articles[0]?.article_id);
  const { data: backSourcesRaw = [] } = useArticleBackSources(specificArticle?.article_id ?? articles[0]?.article_id);
  const { data: allSourcesRaw = [] } = useSources();
  const { data: existingVoteRaw } = useUserVote(specificRound?.round_id ?? activeRounds[0]?.round_id);
  const { data: detailedVotes = [] } = useRoundVotesDetailed(specificRound?.round_id ?? activeRounds[0]?.round_id);
  const placeVoteMutation = usePlaceVote();

  const article = specificArticle ?? articles[0];
  const round = specificRound ?? activeRounds[0];
  const backSourcesData = backSourcesRaw as BackSourceRecord[];
  const sourceCatalog = allSourcesRaw as SourceCatalogRecord[];
  const existingVote = (existingVoteRaw as ExistingVoteRecord) ?? null;

  const sourceInfoList = useMemo<SourceInfo[]>(() => {
    if (!backSourcesData.length) return [];

    return backSourcesData.map((backSource, index) => {
      const matched = sourceCatalog.find(
        (source) =>
          source.source_id === backSource.source_id ||
          source.domain === backSource.domain ||
          source.name === backSource.name ||
          source.name === backSource.source_name
      );

      return buildSourceInfo(backSource, matched, index);
    });
  }, [backSourcesData, sourceCatalog]);

  const [phase, setPhase] = useState<Phase>("article");
  const [stakeAmount, setStakeAmount] = useState(50);
  const [selectedVote, setSelectedVote] = useState<"credible" | "not_credible" | null>(null);
  const [betLocked, setBetLocked] = useState(false);
  const [voteStep, setVoteStep] = useState(1);
  const [activeSourceIdx, setActiveSourceIdx] = useState(0);
  const [detailTab, setDetailTab] = useState<"article" | "publisher">("publisher");
  const [commentFilter, setCommentFilter] = useState<"today" | "week" | "month">("today");
  const [redirectCountdown, setRedirectCountdown] = useState(3);
  const [ageReference] = useState(() => Date.now());
  const countdown = useCountdown(round?.closes_at ?? "");

  const { dataPoints: liveMomentumPoints, isStreaming } = useRoundStream(round?.round_id);

  const articleRef = useRef<HTMLDivElement>(null);
  const sourcesRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const votingRef = useRef<HTMLDivElement>(null);
  const titleMeasureRef = useRef<HTMLDivElement>(null);
  const [titleSize, setTitleSize] = useState({ width: 560, height: 190 });

  useEffect(() => {
    const element = titleMeasureRef.current;
    if (!element) return;
    setTitleSize({ width: element.offsetWidth, height: element.offsetHeight });
  }, [article?.headline]);

  useEffect(() => {
    if (!betLocked || !article) return;

    const intervalId = window.setInterval(() => {
      setRedirectCountdown((current) => {
        if (current <= 1) {
          window.clearInterval(intervalId);
          router.replace(`/article/${article.article_id}`);
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [article, betLocked, router]);

  const historicalMomentumPoints = useMemo(
    () => buildOddsFromVotes(detailedVotes as RoundVoteDetail[]),
    [detailedVotes]
  );

  const credPct =
    round && round.total_credits_staked > 0
      ? Math.round((round.credible_credits / round.total_credits_staked) * 100)
      : 50;

  const momentumData = useMemo(() => {
    if (liveMomentumPoints.length >= 2) return liveMomentumPoints;
    if (historicalMomentumPoints.length >= 2) return historicalMomentumPoints;
    return buildFallbackMomentum(credPct, round?.total_credits_staked ?? 0);
  }, [credPct, historicalMomentumPoints, liveMomentumPoints, round?.total_credits_staked]);

  const choicePool =
    !round || selectedVote === null
      ? 0
      : (selectedVote === "credible" ? round.credible_credits : round.not_credible_credits) + stakeAmount;
  const totalPool = (round?.total_credits_staked ?? 0) + stakeAmount;
  const potentialPayout = choicePool > 0 ? Math.round((stakeAmount / choicePool) * totalPool) : 0;
  const stakeTier: "low" | "mid" | "high" =
    stakeAmount <= 25 ? "low" : stakeAmount <= 100 ? "mid" : "high";

  const resolvedActiveSourceIdx = sourceInfoList[activeSourceIdx] ? activeSourceIdx : 0;
  const activeSource = sourceInfoList[resolvedActiveSourceIdx] ?? null;

  const commentFeed = useMemo<CommentWithAge[]>(
    () =>
      comments.map((comment) => ({
        ...comment,
        daysAgo: Math.max(
          0,
          Math.floor((ageReference - new Date(comment.created_at).getTime()) / 86400000)
        ),
      })),
    [ageReference, comments]
  );

  const filteredComments = useMemo(() => {
    return commentFeed.filter((comment) => {
      if (commentFilter === "today") return comment.daysAgo < 1;
      if (commentFilter === "week") return comment.daysAgo <= 7;
      return comment.daysAgo <= 30;
    });
  }, [commentFeed, commentFilter]);

  const relatedSourceArticles = useMemo(() => {
    if (!activeSource || !article) return [];
    return articles.filter(
      (candidate) =>
        candidate.source_id === activeSource.sourceId &&
        candidate.article_id !== article.article_id
    );
  }, [activeSource, article, articles]);

  if (!article || !round) return null;

  const paragraphs = article.article_text.split("\n\n");
  const articleDateLabel = article.published_date
    ? new Date(article.published_date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Undated";

  const averageSourceCredibility = sourceInfoList.length
    ? Math.round(
        sourceInfoList.reduce((sum, source) => sum + source.credScore, 0) / sourceInfoList.length
      )
    : null;

  const MINI_W = 360;
  const miniScale = MINI_W / titleSize.width;
  const miniHeight = titleSize.height * miniScale;

  function handlePlaceBet() {
    const articleElement = articleRef.current;
    const sourcesElement = sourcesRef.current;
    if (!articleElement || !sourcesElement) return;

    articleElement.scrollTo({ top: 0, behavior: "smooth" });

    setTimeout(() => {
      gsap.set(".s-node", { x: 400, opacity: 0, scale: 0.7 });
      gsap.set(".s-conn", { scaleX: 0, opacity: 0 });
      gsap.set(".s-mini", { opacity: 0 });
      gsap.set(".s-inst", { opacity: 0, x: -20 });
      gsap.set(".s-hint", { opacity: 0, x: 20 });

      const titleElement = articleElement.querySelector(".a-title") as HTMLElement | null;
      const miniElement = sourcesElement.querySelector(".s-mini") as HTMLElement | null;
      if (!titleElement || !miniElement) return;

      const titleRect = titleElement.getBoundingClientRect();
      const miniRect = miniElement.getBoundingClientRect();
      const targetScale = miniRect.width / titleRect.width;
      const targetX =
        miniRect.left + miniRect.width / 2 - (titleRect.left + titleRect.width / 2);
      const targetY =
        miniRect.top + miniRect.height / 2 - (titleRect.top + titleRect.height / 2);

      const timeline = gsap.timeline();

      timeline
        .to(".a-para", {
          x: -220,
          opacity: 0,
          stagger: 0.035,
          duration: 0.35,
          ease: "power3.in",
        })
        .to(
          ".a-side",
          {
            x: 120,
            opacity: 0,
            stagger: 0.05,
            duration: 0.3,
            ease: "power2.in",
          },
          "-=0.2"
        )
        .to(".a-cta", { opacity: 0, y: 20, duration: 0.25 }, "-=0.1")
        .to(
          articleElement,
          {
            backgroundColor: "rgba(252,251,248,0)",
            duration: 0.55,
            ease: "power2.inOut",
          },
          "-=0.15"
        )
        .to(
          ".a-title",
          {
            x: targetX,
            y: targetY,
            scale: targetScale,
            duration: 0.95,
            ease: "power3.inOut",
          },
          "-=0.48"
        )
        .to(
          ".s-node",
          {
            x: 0,
            opacity: 1,
            scale: 1,
            stagger: 0.09,
            duration: 0.55,
            ease: "power2.out",
          },
          "-=0.45"
        )
        .to(
          ".s-conn",
          {
            scaleX: 1,
            opacity: 1,
            stagger: 0.08,
            duration: 0.32,
            ease: "power2.out",
          },
          "-=0.15"
        )
        .to(".a-title", { opacity: 0, duration: 0.16 })
        .set(".s-mini", { opacity: 1 })
        .set(articleElement, { pointerEvents: "none" })
        .call(() => setPhase("sources"))
        .set(sourcesElement, { pointerEvents: "auto" })
        .to(".s-inst", { opacity: 1, x: 0, duration: 0.35, ease: "power2.out" }, "-=0.15")
        .to(".s-hint", { opacity: 1, x: 0, duration: 0.35, ease: "power2.out" }, "-=0.22");
    }, 360);
  }

  function handleSourceClick(index: number) {
    const sourcesElement = sourcesRef.current;
    const detailElement = detailRef.current;
    if (!sourcesElement || !detailElement) return;

    setActiveSourceIdx(index);
    setDetailTab("publisher");
    setCommentFilter("today");

    const timeline = gsap.timeline();

    timeline
      .fromTo(
        `.s-vert-conn-${index}`,
        { scaleY: 0, opacity: 0 },
        { scaleY: 1, opacity: 1, duration: 0.35, ease: "power2.out" }
      )
      .fromTo(
        `.s-article-card-${index}`,
        { opacity: 0, y: -20, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)" },
        "-=0.05"
      )
      .to(`.s-node:not(.s-node-${index})`, {
        x: 200,
        opacity: 0,
        duration: 0.35,
        ease: "power2.in",
      })
      .to(".s-conn", { opacity: 0, duration: 0.25 }, "-=0.35")
      .to(".s-mini", { x: 180, opacity: 0, duration: 0.35 }, "-=0.35")
      .to(".s-inst", { opacity: 0, x: -20, duration: 0.28 }, "-=0.35")
      .to(".s-hint", { opacity: 0, x: 20, duration: 0.28 }, "-=0.35")
      .to(sourcesElement, { y: -64, duration: 0.46, ease: "power2.inOut" }, "-=0.08")
      .call(() => {
        gsap.set(sourcesElement, { pointerEvents: "none" });
        setPhase("sourceDetail");
        gsap.set(detailElement, { opacity: 0, y: 32, pointerEvents: "auto" });
        detailElement.scrollTop = 0;
      })
      .to(sourcesElement, { opacity: 0, duration: 0.24 })
      .to(detailElement, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, "-=0.12");
  }

  function handleTitleClick() {
    const sourcesElement = sourcesRef.current;
    const votingElement = votingRef.current;
    if (!sourcesElement || !votingElement) return;

    const timeline = gsap.timeline();
    timeline
      .to(sourcesElement, { opacity: 0, scale: 1.04, duration: 0.35, ease: "power2.in" })
      .call(() => {
        gsap.set(sourcesElement, { pointerEvents: "none" });
        setPhase("voting");
        setVoteStep(1);
        setSelectedVote(null);
        setBetLocked(false);
        setRedirectCountdown(3);
        gsap.set(votingElement, { opacity: 0, x: 44, pointerEvents: "auto" });
        votingElement.scrollTop = 0;
      })
      .to(votingElement, { opacity: 1, x: 0, duration: 0.4, ease: "power2.out" });
  }

  function handleBack() {
    const currentScene = phase === "sourceDetail" ? detailRef.current : votingRef.current;
    const sourcesElement = sourcesRef.current;
    if (!currentScene || !sourcesElement) return;

    const timeline = gsap.timeline();

    timeline
      .to(currentScene, { opacity: 0, y: 26, duration: 0.35, ease: "power2.in" })
      .call(() => {
        gsap.set(currentScene, { pointerEvents: "none" });
        setPhase("sources");
        gsap.set(sourcesElement, { y: 0 });
        gsap.set(".s-node", { opacity: 1, x: 0, scale: 1 });
        sourceInfoList.forEach((_, index) => {
          gsap.set(`.s-article-card-${index}`, { opacity: 0 });
          gsap.set(`.s-vert-conn-${index}`, { scaleY: 0, opacity: 0 });
        });
      })
      .to(sourcesElement, { opacity: 1, duration: 0.25 })
      .to(".s-node", { scale: 1, x: 0, y: 0, duration: 0.6, ease: "power2.out" }, "-=0.1")
      .to(".s-conn", { opacity: 1, scaleX: 1, duration: 0.4, ease: "power2.out" }, "-=0.45")
      .to(".s-mini", { x: 0, opacity: 1, duration: 0.45, ease: "power2.out" }, "-=0.4")
      .to(".s-inst", { opacity: 1, x: 0, duration: 0.32, ease: "power2.out" }, "-=0.25")
      .to(".s-hint", { opacity: 1, x: 0, duration: 0.32, ease: "power2.out" }, "-=0.3")
      .set(sourcesElement, { pointerEvents: "auto" });
  }

  function goToStep(nextStep: number) {
    const votingElement = votingRef.current;
    if (!votingElement) {
      setVoteStep(nextStep);
      return;
    }

    const content = votingElement.querySelector(".vs-content") as HTMLElement | null;
    if (!content) {
      setVoteStep(nextStep);
      return;
    }

    const direction = nextStep > voteStep ? 1 : -1;
    gsap.to(content, {
      x: -48 * direction,
      opacity: 0,
      duration: 0.22,
      ease: "power2.in",
      onComplete: () => {
        setVoteStep(nextStep);
        gsap.fromTo(
          content,
          { x: 48 * direction, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.32, ease: "power2.out" }
        );
      },
    });
  }

  function handleVoteChoice(choice: "credible" | "not_credible") {
    setSelectedVote(choice);
    goToStep(3);
  }

  const discussionPreview = filteredComments.slice(0, 4);

  return (
    <div className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(194,114,74,0.18),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(13,148,136,0.14),_transparent_22%),linear-gradient(180deg,_#F8F6F2_0%,_#FAFAF9_44%,_#F4F0E8_100%)] text-[#292524]">
      <header className="relative z-30 mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 py-5 lg:px-8">
        <div>
          <p className="font-credit text-[11px] uppercase tracking-[0.24em] text-[#A8A29E]">
            TruthStake
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Article Voting Flow</h1>
        </div>
        <div className="flex items-center gap-3">
          {existingVote?.vote_choice ? (
            <div className="rounded-full border border-[#E7E5E4] bg-white/80 px-4 py-2 text-sm text-[#57534E] shadow-[0_8px_24px_rgba(41,37,36,0.05)]">
              Existing position:{" "}
              <span className="font-semibold">
                {existingVote.vote_choice === "credible" ? "Credible" : "Not Credible"} ·{" "}
                {existingVote.credits_staked ?? 0} credits
              </span>
            </div>
          ) : null}
          <div className="flex items-center gap-2 rounded-full border border-[#E7E5E4] bg-white/85 px-4 py-2 shadow-[0_8px_24px_rgba(41,37,36,0.05)]">
            <Coins className="h-4 w-4 text-[#C2724A]" />
            <span className="font-credit text-sm font-bold">{user.credits.toLocaleString()}</span>
          </div>
        </div>
      </header>

      <div className="relative mx-auto flex h-[calc(100vh-98px)] w-full max-w-[1440px] px-4 pb-4 lg:px-6 lg:pb-6">
        <div className="relative flex-1 overflow-hidden rounded-[34px] border border-white/60 bg-[#FCFBF8]/80 shadow-[0_30px_100px_rgba(41,37,36,0.16)]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(194,114,74,0.11),_transparent_32%),radial-gradient(circle_at_bottom_right,_rgba(13,148,136,0.08),_transparent_26%)]" />

          <div
            ref={articleRef}
            className="absolute inset-0 z-20 overflow-y-auto bg-[#FCFBF8]"
            style={{ pointerEvents: phase === "article" ? "auto" : "none" }}
          >
            <div className="mx-auto max-w-[1400px] px-6 py-7 lg:px-8 lg:py-8">
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_360px]">
                <div className="min-w-0 space-y-6">
                  <div
                    ref={titleMeasureRef}
                    className="a-title max-w-[720px] rounded-[32px] border border-[#E7E5E4] bg-white px-7 py-6 shadow-[0_18px_60px_rgba(41,37,36,0.08)]"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-[#C2724A]/12 px-3 py-1 font-credit text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C2724A]">
                        {TOPIC_LABELS[article.topic]}
                      </span>
                      <span className="rounded-full bg-[#0D9488]/10 px-3 py-1 font-credit text-[11px] font-semibold text-[#0D9488]">
                        Market open
                      </span>
                      <span className="rounded-full bg-[#F5F5F4] px-3 py-1 font-credit text-[11px] font-semibold text-[#78716C]">
                        Blind publisher evaluation
                      </span>
                    </div>
                    <h2 className="mt-4 text-[34px] font-bold leading-[1.08] tracking-tight text-[#292524]">
                      {article.headline}
                    </h2>
                    <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-[#78716C]">
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-[#A8A29E]" />
                        {countdown}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Coins className="h-4 w-4 text-[#A8A29E]" />
                        {round.total_credits_staked.toLocaleString()} credits staked
                      </span>
                      <span>{articleDateLabel}</span>
                    </div>
                  </div>

                  <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
                    <div className="space-y-4">
                      {paragraphs.map((paragraph, index) => (
                        <p
                          key={`${paragraph.slice(0, 16)}-${index}`}
                          className={`a-para text-[16px] leading-[1.8] text-[#292524] ${
                            paragraph.startsWith('"') || paragraph.startsWith("\u201c")
                              ? "italic"
                              : ""
                          }`}
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>

                    <div className="a-side space-y-4 self-start">
                      <Panel className="p-5">
                        <p className="font-credit text-[10px] tracking-[0.2em] text-[#A8A29E]">
                          BLIND MARKET NOTE
                        </p>
                        <p className="mt-3 text-sm leading-6 text-[#57534E]">
                          The primary publisher stays hidden until settlement. You can still inspect the
                          article&apos;s evidence chain and the market&apos;s momentum before staking credits.
                        </p>
                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <div className="rounded-2xl bg-[#FAFAF9] px-3 py-3">
                            <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">REFERENCES</p>
                            <p className="mt-1 text-lg font-semibold text-[#292524]">{sourceInfoList.length}</p>
                          </div>
                          <div className="rounded-2xl bg-[#FAFAF9] px-3 py-3">
                            <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">AVG SCORE</p>
                            <p className="mt-1 text-lg font-semibold text-[#292524]">
                              {averageSourceCredibility ?? "--"}%
                            </p>
                          </div>
                        </div>
                      </Panel>

                      <SourceListCard
                        sources={sourceInfoList.slice(0, 3)}
                        title="Cited Sources"
                        compact
                      />
                    </div>
                  </div>

                  <button
                    onClick={handlePlaceBet}
                    className="a-cta inline-flex h-[58px] items-center gap-2 rounded-full bg-[#C2724A] px-7 text-base font-semibold text-white shadow-[0_16px_36px_rgba(194,114,74,0.28)] transition-transform active:scale-[0.98]"
                  >
                    Inspect sources & market
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </div>

                <div className="a-side space-y-5 xl:sticky xl:top-0 xl:self-start">
                  <MomentumCard
                    data={momentumData}
                    credPct={credPct}
                    totalCredits={round.total_credits_staked}
                    live={isStreaming}
                  />

                  <Panel className="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold">Market framing</h3>
                        <p className="mt-1 text-xs text-[#A8A29E]">What the current crowd is leaning toward.</p>
                      </div>
                      <BarChart3 className="h-5 w-5 text-[#C2724A]" />
                    </div>
                    <div className="mt-4 rounded-[24px] bg-[#FAFAF9] p-4">
                      <div className="flex items-center justify-between text-sm font-semibold">
                        <span className="text-[#0D9488]">Credible {credPct}%</span>
                        <span className="text-[#C2724A]">{100 - credPct}% skeptical</span>
                      </div>
                      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-[#E7E5E4]">
                        <div
                          className="h-full rounded-full bg-[#0D9488]"
                          style={{ width: `${credPct}%` }}
                        />
                      </div>
                      <p className="mt-4 text-sm leading-6 text-[#57534E]">
                        Read the article, inspect the cited evidence, then decide whether the current market
                        is correctly priced.
                      </p>
                    </div>
                  </Panel>
                </div>
              </div>
            </div>
          </div>

          <div
            ref={sourcesRef}
            className="absolute inset-0 z-10 px-6 py-7 lg:px-8 lg:py-8"
            style={{ pointerEvents: "none" }}
          >
            <div className="mx-auto grid h-full max-w-[1400px] gap-6 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
              <Panel className="s-inst flex h-full flex-col justify-between p-5">
                <div>
                  <p className="font-credit text-[11px] tracking-[0.22em] text-[#A8A29E]">
                    CITED SOURCE NETWORK
                  </p>
                  <h2 className="mt-3 text-[26px] font-bold leading-tight">
                    Inspect the evidence chain before you stake.
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-[#57534E]">
                    Each circle is a cited source from the article. Open any node to read the citation excerpt,
                    credibility trend, and the publisher&apos;s reliability profile.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#FAFAF9] px-3 py-3">
                    <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">SOURCES</p>
                    <p className="mt-1 text-lg font-semibold">{sourceInfoList.length}</p>
                  </div>
                  <div className="rounded-2xl bg-[#FAFAF9] px-3 py-3">
                    <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">DISCUSSION</p>
                    <p className="mt-1 text-lg font-semibold">{comments.length}</p>
                  </div>
                </div>
              </Panel>

              <Panel className="relative flex min-h-[620px] items-center justify-center overflow-hidden px-5 py-6">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(194,114,74,0.1),_transparent_42%)]" />
                <div className="relative flex w-full flex-col items-center justify-center gap-8">
                  <div className="flex w-full items-center justify-center gap-0 overflow-visible px-2">
                    {sourceInfoList.length > 0 ? (
                      <>
                        {sourceInfoList.map((source, index) => (
                          <div key={source.sourceId} className="contents">
                            {index > 0 ? (
                              <div className="s-conn h-[4px] w-14 shrink-0 origin-left rounded-full bg-[#D6D3D1]" />
                            ) : null}
                            <div className={`s-node s-node-${index} relative shrink-0`}>
                              <button className="group" onClick={() => handleSourceClick(index)}>
                                <div
                                  className={`flex items-center justify-center rounded-full bg-[#F1F1F1] transition-all duration-200 group-hover:scale-[1.05] ${
                                    index === 0
                                      ? "shadow-[0_12px_40px_rgba(194,114,74,0.24)]"
                                      : "shadow-[0_8px_26px_rgba(41,37,36,0.08)]"
                                  }`}
                                  style={{
                                    width: index === 0 ? 230 : 205,
                                    height: index === 0 ? 230 : 205,
                                    border: index === 0 ? "4px solid #C2724A" : "3px solid #D6D3D1",
                                  }}
                                >
                                  <span
                                    className={`whitespace-pre-line text-center leading-tight ${
                                      index === 0
                                        ? "text-[26px] font-bold text-[#292524]"
                                        : "text-[22px] font-semibold text-[#78716C]"
                                    }`}
                                  >
                                    {source.label}
                                  </span>
                                </div>
                              </button>
                              <div className="absolute left-1/2 top-full flex -translate-x-1/2 flex-col items-center pt-2">
                                <div
                                  className={`s-vert-conn s-vert-conn-${index} h-12 w-[3px] origin-top rounded-full bg-[#D6D3D1]`}
                                  style={{ opacity: 0, transform: "scaleY(0)" }}
                                />
                                <div
                                  className={`s-article-card s-article-card-${index}`}
                                  style={{ opacity: 0, width: index === 0 ? 240 : 220 }}
                                >
                                  <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-[0_10px_30px_rgba(41,37,36,0.08)]">
                                    <p className="font-credit text-[9px] tracking-[0.18em] text-[#A8A29E]">
                                      CITATION SNAPSHOT
                                    </p>
                                    <p className="mt-2 text-sm font-semibold text-[#292524]">{source.name}</p>
                                    <p className="mt-1 text-xs text-[#78716C]">{source.domain}</p>
                                    <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
                                      {source.citation
                                        ? `“${truncateText(source.citation, 92)}”`
                                        : "No citation excerpt captured in the response."}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="s-conn h-[4px] w-14 shrink-0 origin-left rounded-full bg-[#D6D3D1]" />
                      </>
                    ) : null}

                    <button className="s-mini shrink-0 cursor-pointer text-left" onClick={handleTitleClick}>
                      <div className="overflow-hidden" style={{ width: MINI_W, height: miniHeight }}>
                        <div
                          className="origin-top-left"
                          style={{ transform: `scale(${miniScale})`, width: titleSize.width }}
                        >
                          <div className="rounded-[32px] border border-[#E7E5E4] bg-white px-7 py-6 shadow-[0_18px_60px_rgba(41,37,36,0.08)]">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="rounded-full bg-[#C2724A]/12 px-3 py-1 font-credit text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C2724A]">
                                {TOPIC_LABELS[article.topic]}
                              </span>
                              <span className="rounded-full bg-[#F5F5F4] px-3 py-1 font-credit text-[11px] font-semibold text-[#78716C]">
                                Vote market
                              </span>
                            </div>
                            <p className="mt-4 text-[34px] font-bold leading-[1.08] tracking-tight text-[#292524]">
                              {article.headline}
                            </p>
                            <div className="mt-5 flex items-center gap-4 text-sm text-[#78716C]">
                              <span className="flex items-center gap-1.5">
                                <Coins className="h-4 w-4 text-[#A8A29E]" />
                                {round.total_credits_staked.toLocaleString()} credits staked
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>

                  {sourceInfoList.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D6D3D1] bg-white/70 px-5 py-4 text-center text-sm text-[#78716C]">
                      No cited sources are attached to this article yet. You can still review market momentum
                      and cast a vote.
                    </div>
                  ) : null}
                </div>
              </Panel>

              <div className="s-hint flex h-full flex-col gap-5">
                <MomentumCard
                  data={momentumData}
                  credPct={credPct}
                  totalCredits={round.total_credits_staked}
                  live={isStreaming}
                  compact
                />

                <Panel className="p-5">
                  <p className="font-credit text-[10px] tracking-[0.2em] text-[#A8A29E]">NEXT STEP</p>
                  <h3 className="mt-3 text-lg font-bold">Open any source, or tap the article card to vote.</h3>
                  <p className="mt-3 text-sm leading-6 text-[#57534E]">
                    The cited sources tell you how well-supported the story is. The article card sends you to
                    the staking flow with the same live market context.
                  </p>
                </Panel>
              </div>
            </div>
          </div>

          <div
            ref={detailRef}
            className="absolute inset-0 overflow-y-auto px-6 py-7 lg:px-8 lg:py-8"
            style={{ opacity: 0, pointerEvents: "none" }}
          >
            <div className="mx-auto max-w-[1400px] space-y-6">
              <button
                onClick={handleBack}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#C2724A] shadow-[0_10px_28px_rgba(41,37,36,0.08)]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to source network
              </button>

              {!activeSource ? (
                <Panel className="p-8 text-center">
                  <h2 className="text-xl font-bold">Source details unavailable</h2>
                  <p className="mt-2 text-sm text-[#78716C]">
                    This article does not currently expose a cited-source detail view.
                  </p>
                </Panel>
              ) : (
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="min-w-0 space-y-6">
                    <Panel className="p-6">
                      <div className="flex flex-wrap items-start justify-between gap-5">
                        <div className="flex min-w-0 items-start gap-4">
                          <div
                            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${
                              activeSource.isCredible
                                ? "bg-[#0D9488]/10 text-[#0D9488]"
                                : "bg-[#C2724A]/10 text-[#C2724A]"
                            }`}
                          >
                            <span className="text-sm font-bold">{getInitials(activeSource.name)}</span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-3">
                              <h2 className="text-[28px] font-bold tracking-tight">{activeSource.name}</h2>
                              <span
                                className={`rounded-full px-3 py-1 font-credit text-[11px] font-semibold ${
                                  activeSource.isCredible
                                    ? "bg-[#0D9488]/10 text-[#0D9488]"
                                    : "bg-[#C2724A]/10 text-[#C2724A]"
                                }`}
                              >
                                {activeSource.isCredible ? "Generally credible" : "Lower-confidence outlet"}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[#78716C]">
                              <span className="flex items-center gap-1.5">
                                <Globe className="h-4 w-4 text-[#A8A29E]" />
                                {activeSource.domain}
                              </span>
                              <span>{activeSource.factChecks} rounds scored</span>
                              <span>{activeSource.articleCount.toLocaleString()} articles indexed</span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {[
                            { label: "Credibility", value: `${activeSource.credScore}%` },
                            { label: "Change", value: activeSource.credChange },
                            { label: "Founded", value: activeSource.founded },
                            { label: "Type", value: activeSource.type },
                          ].map((stat) => (
                            <div key={stat.label} className="rounded-2xl bg-[#FAFAF9] px-3 py-3">
                              <p className="font-credit text-[10px] tracking-[0.16em] text-[#A8A29E]">
                                {stat.label}
                              </p>
                              <p className="mt-1 text-sm font-semibold text-[#292524]">{stat.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5 rounded-[24px] bg-[#FAFAF9] p-5">
                        <p className="font-credit text-[10px] tracking-[0.18em] text-[#A8A29E]">
                          ARTICLE CITATION
                        </p>
                        <p className="mt-3 text-base leading-7 text-[#57534E]">
                          {activeSource.citation
                            ? `“${activeSource.citation}”`
                            : "No citation excerpt was captured for this referenced source."}
                        </p>
                      </div>
                    </Panel>

                    <div className="flex rounded-full bg-[#F1F1F1] p-1">
                      {(["publisher", "article"] as const).map((tab) => (
                        <button
                          key={tab}
                          onClick={() => setDetailTab(tab)}
                          className={`flex-1 rounded-full px-4 py-3 text-sm font-medium transition-all ${
                            detailTab === tab ? "bg-white text-[#292524] shadow-sm" : "text-[#A8A29E]"
                          }`}
                        >
                          {tab === "publisher" ? "Publisher profile" : "Articles from this source"}
                        </button>
                      ))}
                    </div>

                    {detailTab === "publisher" ? (
                      <>
                        <Panel className="p-6">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <h3 className="text-lg font-bold">Credibility history</h3>
                              <p className="mt-1 text-sm text-[#A8A29E]">
                                Historical community performance for this cited source.
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-3 py-1 font-credit text-[11px] font-semibold ${
                                activeSource.credChange.startsWith("+")
                                  ? "bg-[#0D9488]/10 text-[#0D9488]"
                                  : "bg-[#C2724A]/10 text-[#C2724A]"
                              }`}
                            >
                              {activeSource.credChange}
                            </span>
                          </div>
                          <div className="mt-5 h-[280px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={activeSource.credChart}>
                                <defs>
                                  <linearGradient id={`source-detail-${activeSource.sourceId}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop
                                      offset="0%"
                                      stopColor={activeSource.isCredible ? "#0D9488" : "#C2724A"}
                                      stopOpacity={0.25}
                                    />
                                    <stop
                                      offset="100%"
                                      stopColor={activeSource.isCredible ? "#0D9488" : "#C2724A"}
                                      stopOpacity={0}
                                    />
                                  </linearGradient>
                                </defs>
                                <XAxis
                                  dataKey="month"
                                  axisLine={false}
                                  tickLine={false}
                                  tick={{ fill: "#A8A29E", fontSize: 11 }}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="score"
                                  stroke={activeSource.isCredible ? "#0D9488" : "#C2724A"}
                                  strokeWidth={3}
                                  fill={`url(#source-detail-${activeSource.sourceId})`}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </Panel>

                        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                          <Panel className="p-5">
                            <div className="flex items-center justify-between">
                              <h3 className="text-lg font-bold">Community discussion</h3>
                              <span className="rounded-full bg-[#F5F5F4] px-3 py-1 font-credit text-[11px] font-semibold text-[#78716C]">
                                {filteredComments.length}
                              </span>
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                              {(["today", "week", "month"] as const).map((filter) => (
                                <button
                                  key={filter}
                                  onClick={() => setCommentFilter(filter)}
                                  className={`rounded-full px-3 py-1.5 font-credit text-[11px] font-semibold transition-all ${
                                    commentFilter === filter
                                      ? "bg-[#C2724A] text-white"
                                      : "bg-[#F1F1F1] text-[#78716C]"
                                  }`}
                                >
                                  {filter === "today" ? "Today" : filter === "week" ? "Past week" : "Past month"}
                                </button>
                              ))}
                            </div>
                            <div className="mt-4 space-y-3">
                              {discussionPreview.length === 0 ? (
                                <div className="rounded-2xl bg-[#FAFAF9] px-4 py-6 text-center text-sm text-[#A8A29E]">
                                  No comments in this time window.
                                </div>
                              ) : (
                                discussionPreview.map((comment) => (
                                  <div
                                    key={comment.comment_id}
                                    className="rounded-2xl border border-[#E7E5E4] bg-[#FAFAF9] px-4 py-3"
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-2">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E7E5E4] text-[11px] font-bold text-[#78716C]">
                                          {comment.username[0]?.toUpperCase()}
                                        </div>
                                        <div>
                                          <p className="text-sm font-semibold text-[#292524]">{comment.username}</p>
                                          <p className="text-[11px] text-[#A8A29E]">
                                            {timeAgo(comment.created_at, ageReference)}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3 text-[11px] text-[#A8A29E]">
                                        <span className="flex items-center gap-1">
                                          <ThumbsUp className="h-3.5 w-3.5" />
                                          {comment.upvotes}
                                        </span>
                                        <span className="flex items-center gap-1">
                                          <MessageCircle className="h-3.5 w-3.5" />
                                          Reply
                                        </span>
                                      </div>
                                    </div>
                                    <p className="mt-3 text-sm leading-6 text-[#57534E]">{comment.content}</p>
                                  </div>
                                ))
                              )}
                            </div>
                          </Panel>

                          <div className="grid gap-4 sm:grid-cols-2">
                            {RADAR_CONFIGS.map((config, chartIdx) => {
                              const radarData = config.axes.map((axis, axisIdx) => ({
                                axis,
                                value: activeSource.radarValues[chartIdx]?.[axisIdx] ?? 0,
                              }));

                              return (
                                <Panel key={config.title} className="p-4">
                                  <p className="text-sm font-semibold text-[#292524]">{config.title}</p>
                                  <div className="mt-3 h-[180px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                      <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="66%">
                                        <PolarGrid stroke="#E7E5E4" strokeWidth={0.75} />
                                        <PolarAngleAxis dataKey="axis" tick={{ fill: "#A8A29E", fontSize: 9 }} />
                                        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                                        <Radar
                                          dataKey="value"
                                          stroke={config.color}
                                          fill={config.color}
                                          fillOpacity={0.14}
                                          strokeWidth={2}
                                          dot={{ r: 2, fill: config.color }}
                                        />
                                      </RadarChart>
                                    </ResponsiveContainer>
                                  </div>
                                </Panel>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-4">
                        {relatedSourceArticles.length === 0 ? (
                          <Panel className="p-6 text-center">
                            <h3 className="text-lg font-bold">No related articles indexed</h3>
                            <p className="mt-2 text-sm text-[#78716C]">
                              This source has no other surfaced articles in the current dataset.
                            </p>
                          </Panel>
                        ) : (
                          relatedSourceArticles.map((relatedArticle) => {
                            const relatedParagraphs = relatedArticle.article_text.split("\n\n").slice(0, 3);
                            const relatedDate = relatedArticle.published_date
                              ? new Date(relatedArticle.published_date).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })
                              : "Undated";

                            return (
                              <Panel key={relatedArticle.article_id} className="p-6">
                                <div className="flex flex-wrap items-center gap-3">
                                  <span className="rounded-full bg-[#C2724A]/12 px-3 py-1 font-credit text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C2724A]">
                                    {TOPIC_LABELS[relatedArticle.topic]}
                                  </span>
                                  <span className="text-xs text-[#A8A29E]">{relatedDate}</span>
                                </div>
                                <h3 className="mt-3 text-2xl font-bold leading-tight tracking-tight">
                                  {relatedArticle.headline}
                                </h3>
                                <div className="mt-5 space-y-4">
                                  {relatedParagraphs.map((paragraph, index) => (
                                    <p key={`${relatedArticle.article_id}-${index}`} className="text-[15px] leading-7 text-[#57534E]">
                                      {paragraph}
                                    </p>
                                  ))}
                                </div>
                              </Panel>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-5">
                    <MomentumCard
                      data={momentumData}
                      credPct={credPct}
                      totalCredits={round.total_credits_staked}
                      live={isStreaming}
                      compact
                      title="Article market momentum"
                    />

                    <SourceListCard
                      sources={sourceInfoList}
                      activeSourceId={activeSource.sourceId}
                      title="Evidence chain"
                      onSelect={setActiveSourceIdx}
                      compact
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            ref={votingRef}
            className="absolute inset-0 overflow-y-auto px-6 py-7 lg:px-8 lg:py-8"
            style={{ opacity: 0, pointerEvents: "none" }}
          >
            <div className="vs-content mx-auto max-w-[1400px]">
              <div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
                <div className="space-y-5">
                  <button
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#C2724A] shadow-[0_10px_28px_rgba(41,37,36,0.08)]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to evidence network
                  </button>

                  <Panel className="p-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-[#C2724A]/12 px-3 py-1 font-credit text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C2724A]">
                        {TOPIC_LABELS[article.topic]}
                      </span>
                      <span className="rounded-full bg-[#F5F5F4] px-3 py-1 font-credit text-[11px] font-semibold text-[#78716C]">
                        Article market
                      </span>
                    </div>
                    <h2 className="mt-4 text-[28px] font-bold leading-tight tracking-tight">
                      {article.headline}
                    </h2>
                    <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-[#78716C]">
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-[#A8A29E]" />
                        {countdown}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Coins className="h-4 w-4 text-[#A8A29E]" />
                        {round.total_credits_staked.toLocaleString()} credits staked
                      </span>
                    </div>
                  </Panel>

                  <MomentumCard
                    data={momentumData}
                    credPct={credPct}
                    totalCredits={round.total_credits_staked}
                    live={isStreaming}
                    compact
                  />

                  <SourceListCard sources={sourceInfoList.slice(0, 3)} title="Cited sources" compact />

                  {existingVote?.vote_choice ? (
                    <Panel className="p-5">
                      <p className="font-credit text-[10px] tracking-[0.18em] text-[#A8A29E]">CURRENT POSITION</p>
                      <p className="mt-3 text-base font-semibold text-[#292524]">
                        {existingVote.vote_choice === "credible" ? "Credible" : "Not Credible"} ·{" "}
                        {existingVote.credits_staked ?? 0} credits
                      </p>
                      <p className="mt-2 text-sm leading-6 text-[#57534E]">
                        You already have an active position in this round. The interface below still lets you
                        explore the redesigned flow.
                      </p>
                    </Panel>
                  ) : null}
                </div>

                <Panel className="min-h-[720px] p-6 lg:p-7">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-credit text-[10px] tracking-[0.22em] text-[#A8A29E]">DESKTOP VOTING FLOW</p>
                      <h2 className="mt-2 text-[30px] font-bold tracking-tight">Commit your position</h2>
                    </div>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={`rounded-full transition-all ${
                            voteStep === step
                              ? "h-2.5 w-8 bg-[#C2724A]"
                              : voteStep > step
                              ? "h-2.5 w-2.5 bg-[#0D9488]"
                              : "h-2.5 w-2.5 bg-[#E7E5E4]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {!betLocked && voteStep === 1 ? (
                    <div className="mt-8 space-y-6">
                      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
                        <div className="rounded-[28px] bg-[#FAFAF9] p-5">
                          <p className="font-credit text-[10px] tracking-[0.18em] text-[#A8A29E]">
                            ARTICLE SNAPSHOT
                          </p>
                          <p className="mt-3 text-base leading-7 text-[#57534E]">
                            {truncateText(paragraphs[0] ?? article.article_text, 320)}
                          </p>
                          <div className="mt-5 rounded-2xl bg-white px-4 py-4">
                            <div className="flex items-center justify-between text-sm font-semibold">
                              <span className="text-[#0D9488]">Credible {credPct}%</span>
                              <span className="text-[#C2724A]">{100 - credPct}% skeptical</span>
                            </div>
                            <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-[#E7E5E4]">
                              <div
                                className="h-full rounded-full bg-[#0D9488]"
                                style={{ width: `${credPct}%` }}
                              />
                            </div>
                            <p className="mt-4 text-sm text-[#78716C]">
                              Review the momentum graph and evidence chain in the left rail before you choose a side.
                            </p>
                          </div>
                        </div>

                        <div className="rounded-[28px] bg-[#292524] p-5 text-white">
                          <p className="font-credit text-[10px] tracking-[0.18em] text-white/60">
                            BEFORE YOU VOTE
                          </p>
                          <ul className="mt-4 space-y-3 text-sm leading-6 text-white/85">
                            <li>Compare the cited outlets, not just the headline.</li>
                            <li>Watch whether the market is accelerating or flattening.</li>
                            <li>Stake only what you can lock until settlement.</li>
                          </ul>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          onClick={() => goToStep(2)}
                          className="inline-flex h-[54px] items-center gap-2 rounded-full bg-[#C2724A] px-7 text-base font-semibold text-white shadow-[0_16px_36px_rgba(194,114,74,0.24)] transition-transform active:scale-[0.98]"
                        >
                          Choose your position
                          <ArrowRight className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {!betLocked && voteStep === 2 ? (
                    <div className="mt-8 space-y-6">
                      <div className="grid gap-5 lg:grid-cols-2">
                        <button
                          onClick={() => handleVoteChoice("credible")}
                          className="rounded-[30px] border border-[#0D9488]/20 bg-[#0D9488]/6 p-6 text-left shadow-[0_12px_34px_rgba(13,148,136,0.08)] transition-transform hover:-translate-y-0.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0D9488] text-white">
                                <ShieldCheck className="h-6 w-6" />
                              </div>
                              <div>
                                <h3 className="text-xl font-bold text-[#292524]">Credible</h3>
                                <p className="mt-1 text-sm text-[#57534E]">
                                  The reporting and cited support look trustworthy.
                                </p>
                              </div>
                            </div>
                            <span className="rounded-full bg-[#0D9488]/12 px-3 py-1 font-credit text-[11px] font-semibold text-[#0D9488]">
                              {credPct}% of credits
                            </span>
                          </div>
                        </button>

                        <button
                          onClick={() => handleVoteChoice("not_credible")}
                          className="rounded-[30px] border border-[#292524]/12 bg-[#292524]/5 p-6 text-left shadow-[0_12px_34px_rgba(41,37,36,0.06)] transition-transform hover:-translate-y-0.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#292524] text-white">
                                <ShieldX className="h-6 w-6" />
                              </div>
                              <div>
                                <h3 className="text-xl font-bold text-[#292524]">Not credible</h3>
                                <p className="mt-1 text-sm text-[#57534E]">
                                  The sourcing or framing looks weak, misleading, or incomplete.
                                </p>
                              </div>
                            </div>
                            <span className="rounded-full bg-[#292524]/8 px-3 py-1 font-credit text-[11px] font-semibold text-[#292524]">
                              {100 - credPct}% of credits
                            </span>
                          </div>
                        </button>
                      </div>

                      <div className="rounded-[28px] bg-[#FAFAF9] p-5">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="font-credit text-[10px] tracking-[0.18em] text-[#A8A29E]">
                              CURRENT MARKET
                            </p>
                            <p className="mt-2 text-sm text-[#57534E]">
                              Total pool: {round.total_credits_staked.toLocaleString()} credits
                            </p>
                          </div>
                          <Scale className="h-6 w-6 text-[#C2724A]" />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {!betLocked && voteStep === 3 ? (
                    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                      <div
                        className={`rounded-[30px] border p-6 transition-all duration-500 ${
                          stakeTier === "high"
                            ? "border-[#C2724A]/30 bg-[#FFF8F3] shadow-[0_18px_48px_rgba(194,114,74,0.14)]"
                            : "border-[#E7E5E4] bg-[#FAFAF9] shadow-[0_12px_34px_rgba(41,37,36,0.05)]"
                        }`}
                      >
                        {stakeTier === "high" ? (
                          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C2724A] to-[#B8935A] px-3 py-1.5 font-credit text-[10px] font-bold tracking-[0.18em] text-white">
                            <Flame className="h-3.5 w-3.5" />
                            HIGH STAKES
                          </div>
                        ) : null}

                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-credit text-[10px] tracking-[0.18em] text-[#A8A29E]">SELECTED SIDE</p>
                            <p
                              className={`mt-2 text-2xl font-bold ${
                                selectedVote === "credible" ? "text-[#0D9488]" : "text-[#292524]"
                              }`}
                            >
                              {selectedVote === "credible" ? "Credible" : "Not Credible"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 shadow-[0_6px_18px_rgba(41,37,36,0.06)]">
                            <Wallet className="h-4 w-4 text-[#A8A29E]" />
                            <span className="font-credit text-sm font-semibold text-[#78716C]">
                              {user.credits.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="mt-6 flex items-center justify-between rounded-[24px] border border-[#E7E5E4] bg-white px-4 py-4">
                          <button
                            onClick={() => setStakeAmount(Math.max(1, stakeAmount - 10))}
                            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E7E5E4] bg-[#FAFAF9] text-[#78716C]"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <div className="flex items-center gap-2">
                            <Coins className="h-5 w-5 text-[#C2724A]" />
                            <span className="font-credit text-[34px] font-bold tracking-tight text-[#292524]">
                              {stakeAmount}
                            </span>
                          </div>
                          <button
                            onClick={() => setStakeAmount(Math.min(user.credits, stakeAmount + 10))}
                            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E7E5E4] bg-[#FAFAF9] text-[#78716C]"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-5 grid grid-cols-3 gap-3 xl:grid-cols-6">
                          {QUICK_STAKE_AMOUNTS.map((amount) => {
                            const isActive = stakeAmount === amount;
                            return (
                              <button
                                key={amount}
                                onClick={() => setStakeAmount(Math.min(user.credits, amount))}
                                className={`rounded-2xl px-4 py-3 font-credit text-[13px] font-semibold transition-all ${
                                  isActive
                                    ? "border border-[#C2724A] bg-[#C2724A]/10 text-[#C2724A]"
                                    : "bg-white text-[#78716C]"
                                }`}
                              >
                                {amount}
                              </button>
                            );
                          })}
                          <button
                            onClick={() => setStakeAmount(user.credits)}
                            className={`rounded-2xl px-4 py-3 font-credit text-[13px] font-bold tracking-[0.14em] transition-all ${
                              stakeAmount === user.credits
                                ? "bg-gradient-to-r from-[#C2724A] to-[#B8935A] text-white"
                                : "bg-white text-[#78716C]"
                            }`}
                          >
                            ALL IN
                          </button>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <Panel className="p-5">
                          <p className="font-credit text-[10px] tracking-[0.18em] text-[#A8A29E]">POTENTIAL PAYOUT</p>
                          <p className="mt-3 text-3xl font-bold text-[#0D9488]">{potentialPayout} credits</p>
                          <p className="mt-2 text-sm leading-6 text-[#57534E]">
                            Credits remain locked until the round settles. Payout depends on the final pool on
                            your chosen side.
                          </p>
                        </Panel>

                        <button
                          onClick={() => {
                            if (selectedVote) {
                              placeVoteMutation.mutate(
                                {
                                  roundId: round.round_id,
                                  userId: user.userId,
                                  choice: selectedVote,
                                  creditsStaked: stakeAmount,
                                },
                                {
                                  onSuccess: () => {
                                    setRedirectCountdown(3);
                                    setBetLocked(true);
                                  },
                                  onError: () => {
                                    setRedirectCountdown(3);
                                    setBetLocked(true);
                                  },
                                }
                              );
                              return;
                            }

                            setRedirectCountdown(3);
                            setBetLocked(true);
                          }}
                          className={`flex h-[58px] w-full items-center justify-center gap-2 rounded-full text-base font-semibold text-white transition-transform active:scale-[0.98] ${
                            stakeTier === "high"
                              ? "bg-gradient-to-r from-[#B8935A] via-[#C2724A] to-[#B8935A] shadow-[0_18px_40px_rgba(194,114,74,0.24)]"
                              : "bg-[#C2724A] shadow-[0_18px_40px_rgba(194,114,74,0.22)]"
                          }`}
                        >
                          {stakeTier === "high" ? <Zap className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                          {stakeTier === "high" ? `Lock in ${stakeAmount} credits` : "Confirm & lock bet"}
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {betLocked ? (
                    <div className="mt-12 flex min-h-[420px] items-center justify-center">
                      <div className="max-w-[480px] rounded-[32px] border border-[#E7E5E4] bg-[#FCFFFE] px-8 py-10 text-center shadow-[0_20px_60px_rgba(41,37,36,0.08)]">
                        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#0D9488] bg-[#0D9488]/12">
                          <ShieldCheck className="h-9 w-9 text-[#0D9488]" />
                        </div>
                        <h3 className="mt-6 text-[30px] font-bold tracking-tight">Bet locked</h3>
                        <p className="mt-3 text-base leading-7 text-[#57534E]">
                          {stakeAmount} credits on{" "}
                          <span
                            className={`font-semibold ${
                              selectedVote === "credible" ? "text-[#0D9488]" : "text-[#292524]"
                            }`}
                          >
                            {selectedVote === "credible" ? "Credible" : "Not Credible"}
                          </span>
                          .
                        </p>
                        <p className="mt-2 text-sm text-[#A8A29E]">
                          The result will resolve when the round closes and the hidden publisher is revealed.
                        </p>
                        <p className="mt-5 font-credit text-[11px] uppercase tracking-[0.22em] text-[#C2724A]">
                          Redirecting to article detail in {redirectCountdown}s
                        </p>
                      </div>
                    </div>
                  ) : null}
                </Panel>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VotePage() {
  return (
    <Suspense>
      <VotePageInner />
    </Suspense>
  );
}
