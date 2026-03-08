"use client";

import { useActivityStream } from "@/hooks/use-activity-stream";

export function ActivityToasts() {
  useActivityStream();
  return null;
}
