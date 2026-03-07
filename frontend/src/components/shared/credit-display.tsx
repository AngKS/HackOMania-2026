import { cn } from "@/lib/utils";
import { Coins } from "lucide-react";

interface CreditDisplayProps {
  amount: number;
  className?: string;
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
}

export function CreditDisplay({
  amount,
  className,
  size = "md",
  showIcon = true,
}: CreditDisplayProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-credit tabular-nums",
        size === "sm" && "text-xs",
        size === "md" && "text-sm",
        size === "lg" && "text-2xl font-bold",
        className
      )}
    >
      {showIcon && (
        <Coins
          className={cn(
            "text-primary",
            size === "sm" && "h-3 w-3",
            size === "md" && "h-4 w-4",
            size === "lg" && "h-6 w-6"
          )}
        />
      )}
      {amount.toLocaleString()}
    </span>
  );
}
