import { cn } from "@/lib/utils";
import { VOTE_CHOICE_CONFIG, type VoteTallies, type VoteChoice } from "@/lib/schemas";

interface OddsBarProps {
  tallies: VoteTallies;
  className?: string;
  showLabels?: boolean;
  compact?: boolean;
}

const CHOICE_ORDER: VoteChoice[] = [
  "credible",
  "mostly_credible",
  "misleading",
  "not_credible",
  "satire",
];

const BAR_COLORS: Record<VoteChoice, string> = {
  credible: "bg-credible",
  mostly_credible: "bg-mostly-credible",
  misleading: "bg-misleading",
  not_credible: "bg-not-credible",
  satire: "bg-satire",
};

export function OddsBar({
  tallies,
  className,
  showLabels = true,
  compact = false,
}: OddsBarProps) {
  const total = Object.values(tallies).reduce((s, v) => s + v, 0);
  const percentages = CHOICE_ORDER.map((choice) => ({
    choice,
    pct: total > 0 ? Math.round((tallies[choice] / total) * 100) : 0,
  })).filter((p) => p.pct > 0);

  return (
    <div className={cn("w-full", className)}>
      {showLabels && (
        <div className={cn("flex flex-wrap gap-x-3 gap-y-1 mb-1.5", compact ? "gap-x-2" : "")}>
          {percentages.map(({ choice, pct }) => {
            const config = VOTE_CHOICE_CONFIG[choice];
            return (
              <span
                key={choice}
                className={cn(
                  "inline-flex items-center gap-1 text-[10px] font-medium",
                  compact && "text-[9px]",
                  config.color
                )}
              >
                <span
                  className={cn("h-1.5 w-1.5 rounded-full", BAR_COLORS[choice])}
                />
                {pct}% {compact ? config.label.slice(0, 6) : config.label}
              </span>
            );
          })}
        </div>
      )}
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
        {percentages.map(({ choice, pct }, i) => (
          <div
            key={choice}
            className={cn(
              BAR_COLORS[choice],
              "transition-all duration-500",
              i === 0 && "rounded-l-full",
              i === percentages.length - 1 && "rounded-r-full"
            )}
            style={{ width: `${pct}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/* Legacy 2-option bar for backward compat */
interface SimpleOddsBarProps {
  credible: number;
  notCredible: number;
  className?: string;
  showLabels?: boolean;
}

export function SimpleOddsBar({
  credible,
  notCredible,
  className,
  showLabels = true,
}: SimpleOddsBarProps) {
  const tallies: VoteTallies = {
    credible,
    mostly_credible: 0,
    misleading: 0,
    not_credible: notCredible,
    satire: 0,
  };
  return <OddsBar tallies={tallies} className={className} showLabels={showLabels} />;
}
