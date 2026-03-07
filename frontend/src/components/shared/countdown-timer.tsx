"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface CountdownTimerProps {
  closesAt: string;
  className?: string;
}

function getTimeLeft(closesAt: string) {
  const diff = new Date(closesAt).getTime() - Date.now();
  if (diff <= 0) return { h: 0, m: 0, s: 0, expired: true, urgent: false };
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return { h, m, s, expired: false, urgent: diff < 600000 };
}

export function CountdownTimer({ closesAt, className }: CountdownTimerProps) {
  const [time, setTime] = useState<ReturnType<typeof getTimeLeft> | null>(null);

  useEffect(() => {
    setTime(getTimeLeft(closesAt));
    const interval = setInterval(() => setTime(getTimeLeft(closesAt)), 1000);
    return () => clearInterval(interval);
  }, [closesAt]);

  if (!time) {
    return (
      <span className={cn("font-credit text-xs text-muted-foreground", className)}>
        --:--:--
      </span>
    );
  }

  if (time.expired) {
    return (
      <span className={cn("font-credit text-xs text-muted-foreground", className)}>
        Closed
      </span>
    );
  }

  return (
    <span
      className={cn(
        "font-credit text-xs tabular-nums",
        time.urgent ? "text-destructive animate-pulse" : "text-muted-foreground",
        className
      )}
    >
      {String(time.h).padStart(2, "0")}:{String(time.m).padStart(2, "0")}:
      {String(time.s).padStart(2, "0")}
    </span>
  );
}
