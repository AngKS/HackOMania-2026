"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RoundStreamEventSchema, type OddsDataPoint } from "@/lib/schemas";
import { queryKeys } from "@/lib/queries/keys";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const MAX_DATA_POINTS = 360; // 30 min at 5s intervals
const MAX_RETRIES = 3;
const POLL_INTERVAL = 30_000;

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

export function useRoundStream(roundId: string | undefined) {
  const queryClient = useQueryClient();
  const [dataPoints, setDataPoints] = useState<OddsDataPoint[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [latestEvent, setLatestEvent] = useState<OddsDataPoint | null>(null);
  const [error, setError] = useState<string | null>(null);

  const esRef = useRef<EventSource | null>(null);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const usingPollingRef = useRef(false);

  const appendDataPoint = useCallback(
    (event: {
      credible_credits: number;
      not_credible_credits: number;
      credible_pct: number;
      not_credible_pct: number;
    }) => {
      const now = Date.now();
      const point: OddsDataPoint = {
        timestamp: now,
        timeLabel: formatTime(now),
        credible_credits: event.credible_credits,
        not_credible_credits: event.not_credible_credits,
        credible_pct: event.credible_pct,
        not_credible_pct: event.not_credible_pct,
      };

      setDataPoints((prev) => {
        const next = [...prev, point];
        return next.length > MAX_DATA_POINTS ? next.slice(-MAX_DATA_POINTS) : next;
      });
      setLatestEvent(point);

      // Update React Query cache so OddsBar etc. get live data
      if (roundId) {
        queryClient.setQueryData(queryKeys.rounds.byId(roundId), (old: any) => {
          if (!old) return old;
          return {
            ...old,
            credible_credits: event.credible_credits,
            not_credible_credits: event.not_credible_credits,
            total_credits_staked: event.credible_credits + event.not_credible_credits,
            tallies: {
              credible: event.credible_credits,
              not_credible: event.not_credible_credits,
            },
          };
        });
      }
    },
    [roundId, queryClient]
  );

  const startPolling = useCallback(() => {
    if (!roundId || pollTimerRef.current) return;
    usingPollingRef.current = true;

    const poll = async () => {
      try {
        const res = await fetch(`${API_BASE}/rounds/${roundId}`);
        if (!res.ok) return;
        const data = await res.json();
        const odds = data.odds ?? data;
        appendDataPoint({
          credible_credits: odds.credible_credits ?? 0,
          not_credible_credits: odds.not_credible_credits ?? 0,
          credible_pct: odds.credible_pct ?? 50,
          not_credible_pct: odds.not_credible_pct ?? 50,
        });
      } catch {
        // ignore polling errors
      }
    };

    poll();
    pollTimerRef.current = setInterval(poll, POLL_INTERVAL);
  }, [roundId, appendDataPoint]);

  const connect = useCallback(() => {
    if (!roundId) return;

    // Close existing connection
    esRef.current?.close();

    const es = new EventSource(`${API_BASE}/rounds/${roundId}/stream`);
    esRef.current = es;

    es.addEventListener("round_update", (e) => {
      const parsed = RoundStreamEventSchema.safeParse(JSON.parse(e.data));
      if (!parsed.success) return;

      retryCountRef.current = 0;
      setIsStreaming(true);
      setError(null);
      appendDataPoint(parsed.data);
    });

    es.onerror = () => {
      es.close();
      setIsStreaming(false);
      retryCountRef.current += 1;

      if (retryCountRef.current >= MAX_RETRIES) {
        setError("SSE connection failed, falling back to polling");
        startPolling();
        return;
      }

      const delay = Math.min(1000 * Math.pow(2, retryCountRef.current - 1), 15000);
      retryTimerRef.current = setTimeout(connect, delay);
    };

    es.onopen = () => {
      setIsStreaming(true);
      setError(null);
      retryCountRef.current = 0;
    };
  }, [roundId, appendDataPoint, startPolling]);

  useEffect(() => {
    if (!roundId) return;

    setDataPoints([]);
    setLatestEvent(null);
    setError(null);
    retryCountRef.current = 0;
    usingPollingRef.current = false;

    connect();

    return () => {
      esRef.current?.close();
      esRef.current = null;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
      setIsStreaming(false);
    };
  }, [roundId, connect]);

  return { dataPoints, isStreaming, latestEvent, error };
}
