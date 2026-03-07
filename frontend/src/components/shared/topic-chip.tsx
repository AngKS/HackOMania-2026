import { cn } from "@/lib/utils";
import { TOPIC_LABELS, TOPIC_COLORS, type Topic } from "@/lib/schemas";

interface TopicChipProps {
  topic: Topic;
  selected?: boolean;
  onClick?: () => void;
  size?: "sm" | "md";
}

export function TopicChip({
  topic,
  selected,
  onClick,
  size = "sm",
}: TopicChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center rounded-full font-medium transition-all",
        size === "sm" && "px-2.5 py-0.5 text-xs",
        size === "md" && "px-4 py-1.5 text-sm",
        onClick && "cursor-pointer hover:scale-105 active:scale-95",
        !onClick && "cursor-default",
        selected
          ? "bg-primary text-primary-foreground ring-2 ring-primary/30"
          : TOPIC_COLORS[topic]
      )}
    >
      {TOPIC_LABELS[topic]}
    </button>
  );
}
