"use client";

import { useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type NextAction = {
  id: string;
  title: string;
  dueLabel?: string; // e.g. "Today, 5 PM"
  priority?: "high" | "normal";
};

export type ReviewItem = {
  id: string;
  title: string;
  submittedBy?: string;
};

export type FailedBatch = {
  id: string;
  name: string;
  reason: string;
  failedCount: number;
};

export type TaskOverviewData = {
  assigned: number;
  pending: number;
  completed: number;
  total: number;
  nextActions: NextAction[];
  review: ReviewItem[];
  failedBatches: FailedBatch[];
};

type Props = {
  data: TaskOverviewData;
  onRetryBatch?: (id: string) => Promise<void> | void;
  onOpenAction?: (id: string) => void;
  onOpenReview?: (id: string) => void;
};

/* --------------------------- Component --------------------------- */

export default function TaskOverview({
  data,
  onRetryBatch,
  onOpenAction,
  onOpenReview,
}: Props) {
  const {
    assigned,
    pending,
    completed,
    total,
    nextActions,
    review,
    failedBatches,
  } = data;
  const [retrying, setRetrying] = useState<string | null>(null);

  // ---- Derive the "mode" of the UI from the data ----
  const hasFailed = failedBatches.length > 0;
  const hasReview = review.length > 0;
  const isEmpty = total === 0;
  const isAllDone = !isEmpty && completed >= total && !hasFailed && !hasReview;

  const mode: "failed" | "review" | "done" | "empty" | "normal" = isEmpty
    ? "empty"
    : hasFailed
      ? "failed"
      : hasReview
        ? "review"
        : isAllDone
          ? "done"
          : "normal";

  const headline = {
    empty: "No tasks yet",
    failed: `${failedBatches.length} failed ${failedBatches.length === 1 ? "batch needs" : "batches need"} attention`,
    review: `${review.length} ${review.length === 1 ? "task is" : "tasks are"} waiting for your review`,
    done: "Everything is complete",
    normal: `${pending} ${pending === 1 ? "task" : "tasks"} left to finish`,
  }[mode];

  const tone = {
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    failed: "border-red-500/50 bg-red-500/10 text-red-300",
    review: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    done: "border-orange-500/50 bg-orange-500/10 text-orange-300",
    normal: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  const pct = (n: number) => (total > 0 ? Math.min(100, (n / total) * 100) : 0);
  const completedPct = Math.round(pct(completed));
  const failedTaskCount = failedBatches.reduce((a, b) => a + b.failedCount, 0);

  const stats = [
    { label: "Assigned to you", value: assigned, accent: false },
    { label: "Pending", value: pending, accent: false },
    { label: "Completed", value: completed, accent: true },
    { label: "Total", value: total, accent: false },
  ];

  async function handleRetry(id: string) {
    if (!onRetryBatch) return;
    try {
      setRetrying(id);
      await onRetryBatch(id);
    } finally {
      setRetrying(null);
    }
  }

  /* ------------------------------ UI ------------------------------ */

  return (
    <section
      aria-label="Task overview"
      className="h-full w-[100%] overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      {/* Status banner: text + colour change with the data */}
      <div
        className={`rounded-xl border px-5 py-4 ${tone}`}
        role={hasFailed ? "alert" : "status"}
      >
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">
          {isEmpty
            ? "Tasks assigned to you will show up here."
            : `${completedPct}% of ${total} tasks completed`}
        </p>
      </div>

      {/* Stats + segmented progress (hidden when there is nothing to show) */}
      {!isEmpty && (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {stats.map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-4"
              >
                <dt className="text-sm text-zinc-400">{s.label}</dt>
                <dd
                  className={`mt-2 text-4xl font-semibold tabular-nums ${
                    s.accent ? "text-white" : "text-white"
                  }`}
                >
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>

          <div
            className="mt-5 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
            role="progressbar"
            aria-valuenow={completedPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Completion"
          >
            <div
              className="bg-green-500"
              style={{ width: `${pct(completed)}%` }}
            />
            <div
              className="bg-yellow-400"
              style={{ width: `${pct(review.length)}%` }}
            />
            <div
              className="bg-red-500"
              style={{ width: `${pct(failedTaskCount)}%` }}
            />
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-400">
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              Completed
            </li>
            {hasReview && (
              <li className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-yellow-400" />
                In review
              </li>
            )}
            {hasFailed && (
              <li className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Failed
              </li>
            )}
          </ul>
        </>
      )}

      {/* Lists: two columns on wide screens, failed batches span full width */}
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {/* Failed batches: only rendered when there are failures */}
        {hasFailed && (
          <div className="lg:col-span-2">
            <h3 className="text-base font-semibold text-white">
              Failed batches
            </h3>
            <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-red-500/40">
              {failedBatches.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {b.name}
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {b.failedCount} {b.failedCount === 1 ? "task" : "tasks"}{" "}
                      failed: {b.reason}
                    </p>
                  </div>
                  {onRetryBatch && (
                    <button
                      type="button"
                      onClick={() => handleRetry(b.id)}
                      disabled={retrying === b.id}
                      className="shrink-0 rounded-md bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-60"
                    >
                      {retrying === b.id ? "Retrying…" : "Retry batch"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Review queue */}
        {hasReview && (
          <div>
            <h3 className="text-base font-semibold text-white">
              Ready for review
            </h3>
            <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-zinc-800">
              {review.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onOpenReview?.(r.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400"
                  >
                    <span className="truncate text-sm text-white">
                      {r.title}
                    </span>
                    {r.submittedBy && (
                      <span className="shrink-0 text-xs text-zinc-400">
                        from {r.submittedBy}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Next actions */}
        {nextActions.length > 0 && (
          <div>
            <h3 className="text-base font-semibold text-white">Next actions</h3>
            <ul className="mt-3 space-y-2">
              {nextActions.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => onOpenAction?.(a.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-800 px-4 py-3 text-left hover:border-orange-500/60 hover:bg-orange-500/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-400"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {a.priority === "high" && (
                        <span className="shrink-0 rounded bg-red-500 px-1.5 py-0.5 text-[11px] font-semibold text-black">
                          High
                        </span>
                      )}
                      <span className="truncate text-sm text-white">
                        {a.title}
                      </span>
                    </span>
                    {a.dueLabel && (
                      <span className="shrink-0 text-xs text-zinc-400">
                        {a.dueLabel}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Hint when work remains but nothing is queued */}
      {!isEmpty && nextActions.length === 0 && !isAllDone && (
        <p className="mt-8 text-sm text-zinc-400">
          No next actions are queued. Pick up a pending task to get started.
        </p>
      )}
    </section>
  );
}
