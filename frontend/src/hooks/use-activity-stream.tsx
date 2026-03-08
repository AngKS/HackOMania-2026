"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ActivityVoteEventSchema,
  ActivityCommentEventSchema,
  VOTE_CHOICE_CONFIG,
  type ActivityEvent,
  type ActivityVoteEvent,
  type ActivityCommentEvent,
} from "@/lib/schemas";
import { useUser } from "@/lib/user-context";
import { queryKeys } from "@/lib/queries";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const MAX_RETRIES = 3;
const MAX_ACTIVITY_EVENTS = 200;
const EMPTY_ACTIVITY_EVENTS: ActivityEvent[] = [];

let activityEvents: ActivityEvent[] = [];
const activityListeners = new Set<() => void>();

function emitActivityFeedChange() {
  for (const listener of activityListeners) {
    listener();
  }
}

function pushActivityEvent(event: ActivityEvent) {
  activityEvents = [
    event,
    ...activityEvents.filter((existing) => {
      if (event.type !== existing.type) return true;
      if (event.type === "vote") return existing.vote_id !== event.vote_id;
      return existing.comment_id !== event.comment_id;
    }),
  ].slice(0, MAX_ACTIVITY_EVENTS);

  emitActivityFeedChange();
}

function resetActivityFeed() {
  activityEvents = [];
  emitActivityFeedChange();
}

function subscribe(listener: () => void) {
  activityListeners.add(listener);
  return () => activityListeners.delete(listener);
}

function getSnapshot() {
  return activityEvents;
}

function ActorName({
  username,
  isBot,
}: {
  username: string;
  isBot: boolean;
}) {
  return (
    <>
      <span className="font-semibold">{username}</span>
      {isBot && (
        <span className="ml-2 inline-flex items-center rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
          Bot
        </span>
      )}
    </>
  );
}

function getServerSnapshot() {
  return EMPTY_ACTIVITY_EVENTS;
}

export function useActivityFeed(limit = 50) {
  const events = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return limit >= events.length ? events : events.slice(0, limit);
}

export function useActivityStream() {
  const { user } = useUser();
  const router = useRouter();
  const queryClient = useQueryClient();
  const esRef = useRef<EventSource | null>(null);
  const connectRef = useRef<() => void>(() => {});
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showVoteToast = useCallback(
    (event: ActivityVoteEvent) => {
      const config = VOTE_CHOICE_CONFIG[event.vote_choice];
      const borderColor =
        event.vote_choice === "credible"
          ? "border-l-teal-500"
          : "border-l-coral-500";
      const icon = event.vote_choice === "credible" ? "🟢" : "🔴";
      const timeStr = new Date(event.voted_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      toast.custom(
        (id) => (
          <div
            onClick={() => {
              toast.dismiss(id);
              router.push(`/article/${event.article_id}`);
            }}
            className={`cursor-pointer rounded-lg border border-l-4 ${borderColor} bg-[#1a1a2e] px-4 py-3 shadow-lg hover:bg-[#1a1a2e]/80 transition-colors min-w-[320px]`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                {icon} New Stake
              </span>
              <span className="text-[10px] text-white/30 font-mono">{timeStr}</span>
            </div>
            <p className="text-sm font-medium text-white">
              <ActorName username={event.username} isBot={event.is_bot} /> staked{" "}
              <span className="font-mono font-bold text-amber-400">{event.credits_staked}</span>{" "}
              credits on{" "}
              <span className={config.color}>{config.label}</span>
            </p>
            <p className="text-[10px] text-white/30 mt-1">
              Click to view article &rarr;
            </p>
          </div>
        ),
        { duration: 6000 }
      );
    },
    [router]
  );

  const showCommentToast = useCallback(
    (event: ActivityCommentEvent) => {
      toast.custom(
        (id) => (
          <div
            onClick={() => {
              toast.dismiss(id);
              router.push(`/article/${event.article_id}`);
            }}
            className="cursor-pointer rounded-lg border border-l-4 border-l-blue-500 bg-[#1a1a2e] px-4 py-3 shadow-lg hover:bg-[#1a1a2e]/80 transition-colors"
          >
            <p className="text-sm font-medium text-white">
              <ActorName username={event.username} isBot={event.is_bot} /> commented
            </p>
            {event.content && (
              <p className="mt-1 text-xs text-white/60 line-clamp-2">
                {event.content}
              </p>
            )}
          </div>
        ),
        { duration: 5000 }
      );
    },
    [router]
  );

  const connect = useCallback(() => {
    esRef.current?.close();

    const es = new EventSource(`${API_BASE}/activity/stream`);
    esRef.current = es;

    es.addEventListener("vote", (e) => {
      try {
        const parsed = ActivityVoteEventSchema.safeParse(JSON.parse(e.data));
        if (!parsed.success) return;

        pushActivityEvent(parsed.data);

        queryClient.invalidateQueries({
          queryKey: queryKeys.rounds.byId(parsed.data.round_id),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.rounds.forArticle(parsed.data.article_id),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.rounds.active,
        });

        if (parsed.data.user_id === user.userId) return;

        showVoteToast(parsed.data);
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener("comment", (e) => {
      try {
        const parsed = ActivityCommentEventSchema.safeParse(JSON.parse(e.data));
        if (!parsed.success) return;

        pushActivityEvent(parsed.data);

        queryClient.invalidateQueries({
          queryKey: queryKeys.comments.forArticle(parsed.data.article_id),
        });

        if (parsed.data.user_id === user.userId) return;

        showCommentToast(parsed.data);
      } catch {
        // ignore parse errors
      }
    });

    es.onerror = () => {
      es.close();
      retryCountRef.current += 1;

      if (retryCountRef.current >= MAX_RETRIES) {
        return; // give up
      }

      const delay = Math.min(
        1000 * Math.pow(2, retryCountRef.current - 1),
        15000
      );
      retryTimerRef.current = setTimeout(() => {
        connectRef.current();
      }, delay);
    };

    es.onopen = () => {
      retryCountRef.current = 0;
    };
  }, [user.userId, showVoteToast, showCommentToast, queryClient]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    if (!user.isLoggedIn) {
      resetActivityFeed();
      return;
    }

    connect();

    return () => {
      esRef.current?.close();
      esRef.current = null;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [user.isLoggedIn, connect]);
}
