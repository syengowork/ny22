"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

interface OrderPollerProps {
  active: boolean;
}

export function OrderPoller({ active }: OrderPollerProps) {
  const router = useRouter();
  const [elapsedSec, setElapsedSec] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const elapsedRef = useRef(0);

  useEffect(() => {
    if (!active) return;
    elapsedRef.current = 0;

    let timerId: number | null = null;
    let stopped = false;

    const scheduleNext = () => {
      if (stopped || elapsedRef.current >= 180) return;
      const delayMs = elapsedRef.current < 60 ? 3000 : 6000;

      timerId = window.setTimeout(() => {
        if (!document.hidden) {
          elapsedRef.current += Math.round(delayMs / 1000);
          setElapsedSec(elapsedRef.current);
          router.refresh();
        }
        scheduleNext();
      }, delayMs);
    };

    scheduleNext();
    return () => {
      stopped = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [active, router]);

  if (!active) return null;

  const timedOut = elapsedSec >= 180;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/55 px-4 py-3 text-xs">
      <div className="flex items-center gap-2.5 text-[var(--fg)]">
        {!timedOut && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
        <span>
          {timedOut
            ? "Auto-check paused. Tap Refresh Status if you just completed payment."
            : "Awaiting live payment confirmation..."}
        </span>
      </div>

      <button
        type="button"
        onClick={() => {
          setRefreshing(true);
          router.refresh();
          window.setTimeout(() => setRefreshing(false), 700);
        }}
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)] hover:underline"
      >
        <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
        <span>Refresh Status</span>
      </button>
    </div>
  );
}