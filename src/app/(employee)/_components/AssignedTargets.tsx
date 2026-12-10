"use client";

import { useEffect, useMemo, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type TargetType = "import" | "validation" | "cleanup";

export type AssignedTarget = {
  id: string;
  type: TargetType;
  title: string;
  description?: string;
  assignedBy?: string;
  /** "YYYY-MM-DD" or a full ISO date-time */
  assignedAt: string;
  /** "YYYY-MM-DD" (due at the end of that day) or a full ISO date-time */
  dueAt: string;
  /** What the target asks for, e.g. 500 */
  goal: number;
  /** How much is done so far */
  done: number;
  /** What is being counted, e.g. "records", "rows", "issues" */
  unit?: string;
  /** false = assigned but not yet accepted by the person */
  acknowledged?: boolean;
};

type Props = {
  targets?: AssignedTarget[];
  /** Pass an ISO date to fix "today" (useful for tests). Otherwise the browser clock is used. */
  now?: string;
  onAcknowledge?: (id: string) => Promise<void> | void;
  onOpen?: (id: string) => void;
};

/* ---------------------------- Helpers ---------------------------- */

const NO_TARGETS: AssignedTarget[] = [];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const TYPE_LABEL: Record<TargetType, string> = {
  import: "Import",
  validation: "Validation",
  cleanup: "Cleanup",
};

const OPEN_LABEL: Record<TargetType, string> = {
  import: "Open import",
  validation: "Open validation",
  cleanup: "Open cleanup",
};

const dayParts = (s: string) => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
};

/** Same text on server and browser: date-only strings are read as written, full dates in UTC */
function formatDay(s: string): string {
  const p = dayParts(s);
  if (p) return `${p.d} ${MONTHS[p.mo - 1]} ${p.y}`;
  const dt = new Date(s);
  return `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

function toDate(s: string, endOfDay: boolean): Date {
  const p = dayParts(s);
  if (p)
    return endOfDay
      ? new Date(p.y, p.mo - 1, p.d, 23, 59, 59)
      : new Date(p.y, p.mo - 1, p.d);
  return new Date(s);
}

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (from: Date, to: Date) =>
  Math.round(
    (startOfDay(to).getTime() - startOfDay(from).getTime()) / 86400000,
  );
const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

type Status =
  | "complete"
  | "overdue"
  | "behind"
  | "soon"
  | "notStarted"
  | "onTrack"
  | "unknown";

type Computed = {
  t: AssignedTarget;
  pct: number;
  complete: boolean;
  status: Status;
  days: number | null; // calendar days until due (negative = overdue)
  expected: number | null; // share of the goal that should be done by now, 0 to 1
  dueDate: Date;
};

const STATUS_LABEL: Record<Status, string> = {
  complete: "Complete",
  overdue: "Overdue",
  behind: "Behind pace",
  soon: "Due soon",
  notStarted: "Not started",
  onTrack: "On track",
  unknown: "",
};

const STATUS_BADGE: Record<Status, string> = {
  complete: "bg-orange-500/20 text-orange-300",
  overdue: "bg-red-500/15 text-red-300",
  behind: "bg-yellow-400/15 text-yellow-200",
  soon: "bg-yellow-400/15 text-yellow-200",
  notStarted: "bg-zinc-700/60 text-zinc-300",
  onTrack: "bg-orange-500/20 text-orange-300",
  unknown: "hidden",
};

function compute(t: AssignedTarget, now: Date | null): Computed {
  const pct = t.goal > 0 ? Math.min(1, Math.max(0, t.done / t.goal)) : 0;
  const complete = t.goal > 0 && t.done >= t.goal;
  const dueDate = toDate(t.dueAt, true);

  if (!now)
    return {
      t,
      pct,
      complete,
      status: complete ? "complete" : "unknown",
      days: null,
      expected: null,
      dueDate,
    };

  const days = daysBetween(now, dueDate);
  const start = toDate(t.assignedAt, false).getTime();
  const span = dueDate.getTime() - start;
  const expected =
    span > 0 ? Math.min(1, Math.max(0, (now.getTime() - start) / span)) : null;

  let status: Status;
  if (complete) status = "complete";
  else if (now.getTime() > dueDate.getTime()) status = "overdue";
  else if (expected !== null && expected > 0.1 && pct < expected - 0.15)
    status = "behind";
  else if (days <= 2) status = "soon";
  else if (t.done === 0) status = "notStarted";
  else status = "onTrack";

  return { t, pct, complete, status, days, expected, dueDate };
}

function dueText(c: Computed): string {
  if (c.days === null) return `Due ${formatDay(c.t.dueAt)}`;
  if (c.complete) return `Due ${formatDay(c.t.dueAt)}`;
  if (c.days < 0)
    return `Due ${formatDay(c.t.dueAt)}, overdue by ${plural(Math.abs(c.days), "day", "days")}`;
  if (c.days === 0) return `Due today, ${formatDay(c.t.dueAt)}`;
  return `Due ${formatDay(c.t.dueAt)}, in ${plural(c.days, "day", "days")}`;
}

const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-orange-500 px-4 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";

/* --------------------------- Component --------------------------- */

export default function AssignedTargets({
  targets = NO_TARGETS,
  now,
  onAcknowledge,
  onOpen,
}: Props) {
  // "Today" is read after the page loads so the server and browser render the same first HTML
  const [clock, setClock] = useState<Date | null>(now ? new Date(now) : null);
  useEffect(() => {
    if (!now) setClock(new Date());
  }, [now]);

  const [typeFilter, setTypeFilter] = useState<TargetType | "all">("all");
  const [hideDone, setHideDone] = useState(false);
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const all = useMemo(
    () =>
      targets
        .map((t) => compute(t, clock))
        .sort((a, b) =>
          a.complete !== b.complete
            ? a.complete
              ? 1
              : -1
            : a.dueDate.getTime() - b.dueDate.getTime(),
        ),
    [targets, clock],
  );

  const open = all.filter((c) => !c.complete);
  const overdue = open.filter((c) => c.status === "overdue");
  const attention = open.filter(
    (c) => c.status === "behind" || c.status === "soon",
  );
  const dueThisWeek = open.filter(
    (c) => c.days !== null && c.days >= 0 && c.days <= 7,
  );
  const avgProgress =
    open.length > 0 ? open.reduce((a, c) => a + c.pct, 0) / open.length : 0;
  const nextDue = open.find((c) => c.status !== "overdue") ?? open[0];

  const typeCount = (t: TargetType) => all.filter((c) => c.t.type === t).length;
  const visible = all.filter(
    (c) =>
      (typeFilter === "all" || c.t.type === typeFilter) &&
      !(hideDone && c.complete),
  );

  // ---- Derive the "mode" of the UI from the data ----
  const mode: "empty" | "overdue" | "attention" | "done" | "onTrack" =
    all.length === 0
      ? "empty"
      : open.length === 0
        ? "done"
        : overdue.length > 0
          ? "overdue"
          : attention.length > 0
            ? "attention"
            : "onTrack";

  const headline = {
    empty: "No targets assigned",
    overdue: `${plural(overdue.length, "target is", "targets are")} overdue`,
    attention: `${plural(attention.length, "target needs", "targets need")} attention`,
    done: "All assigned targets are complete",
    onTrack: "You're on track",
  }[mode];

  const subline = {
    empty:
      "Targets assigned to you will show up here with due dates and progress.",
    overdue: "Start with the overdue targets, then the ones due soon.",
    attention: "These are behind pace or due within two days.",
    done: "Nothing is waiting on you.",
    onTrack: "Every open target is moving at the pace its due date needs.",
  }[mode];

  const tone = {
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    overdue: "border-red-500/50 bg-red-500/10 text-red-300",
    attention: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    done: "border-orange-500/50 bg-orange-500/10 text-orange-300",
    onTrack: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  async function accept(id: string) {
    setBusy(id);
    setError(null);
    try {
      await onAcknowledge?.(id);
      setAccepted((p) => ({ ...p, [id]: true }));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The target could not be accepted. Try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Assigned targets"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      <div className={`rounded-xl border px-5 py-4 ${tone}`} role="status">
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{subline}</p>
        {mode !== "empty" && mode !== "done" && nextDue && (
          <p className="mt-2 text-sm opacity-90">
            Next due: {nextDue.t.title}. {dueText(nextDue)}.
          </p>
        )}
      </div>

      {mode !== "empty" && (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: "Open targets",
                value: String(open.length),
                cls: "text-white",
              },
              {
                label: "Due in 7 days",
                value: clock ? String(dueThisWeek.length) : "-",
                cls: "text-white",
              },
              {
                label: "Overdue",
                value: clock ? String(overdue.length) : "-",
                cls: overdue.length > 0 ? "text-red-400" : "text-white",
              },
              {
                label: "Completed",
                value: String(all.length - open.length),
                cls: "text-orange-400",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-4"
              >
                <dt className="text-sm text-zinc-400">{s.label}</dt>
                <dd
                  className={`mt-2 text-4xl font-semibold tabular-nums ${s.cls}`}
                >
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>

          {open.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Average progress across open targets</span>
                <span className="tabular-nums">
                  {Math.round(avgProgress * 100)}%
                </span>
              </div>
              <div
                className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
                role="progressbar"
                aria-valuenow={Math.round(avgProgress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Average progress across open targets"
              >
                <div
                  className="h-full bg-orange-500"
                  style={{ width: `${avgProgress * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter by type"
              className="flex overflow-hidden rounded-md border border-zinc-700 text-sm"
            >
              {(["all", "import", "validation", "cleanup"] as const)
                .filter((f) => f === "all" || typeCount(f) > 0)
                .map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={typeFilter === f}
                    onClick={() => setTypeFilter(f)}
                    className={`px-3.5 py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400 ${
                      typeFilter === f
                        ? "bg-orange-500 font-semibold text-black"
                        : "text-zinc-300 hover:bg-zinc-900"
                    }`}
                  >
                    {f === "all"
                      ? `All (${all.length})`
                      : `${TYPE_LABEL[f]} (${typeCount(f)})`}
                  </button>
                ))}
            </div>

            {all.length > open.length && (
              <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
                <input
                  type="checkbox"
                  checked={hideDone}
                  onChange={(e) => setHideDone(e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
                Hide completed
              </label>
            )}
          </div>

          {error && (
            <p className="mt-3 text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          {/* Targets */}
          <ul className="mt-4 space-y-4">
            {visible.length === 0 && (
              <li className="rounded-xl border border-zinc-800 px-4 py-8 text-center text-sm text-zinc-500">
                No targets match these filters.
              </li>
            )}
            {visible.map((c) => {
              const { t } = c;
              const isNew = t.acknowledged === false && !accepted[t.id];
              const unit = t.unit ?? "records";
              const barTone =
                c.status === "overdue"
                  ? "bg-red-500"
                  : c.status === "behind" || c.status === "soon"
                    ? "bg-yellow-400"
                    : "bg-orange-500";
              return (
                <li
                  key={t.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-200">
                          {TYPE_LABEL[t.type]}
                        </span>
                        {isNew && (
                          <span className="rounded bg-orange-500 px-2 py-0.5 text-xs font-semibold text-black">
                            New
                          </span>
                        )}
                        {c.status !== "unknown" && (
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[c.status]}`}
                          >
                            {STATUS_LABEL[c.status]}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-white">
                        {t.title}
                      </h3>
                      {t.description && (
                        <p className="mt-1 max-w-2xl text-sm text-zinc-400">
                          {t.description}
                        </p>
                      )}
                    </div>

                    <div className="text-right text-sm">
                      <p
                        className={
                          c.status === "overdue"
                            ? "text-red-300"
                            : "text-zinc-200"
                        }
                      >
                        {dueText(c)}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        Assigned {formatDay(t.assignedAt)}
                        {t.assignedBy ? ` by ${t.assignedBy}` : ""}
                      </p>
                    </div>
                  </div>

                  {/* Progress, with a tick showing where the pace should be today */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span className="tabular-nums">
                        {t.done.toLocaleString("en-IN")} of{" "}
                        {t.goal.toLocaleString("en-IN")} {unit}
                      </span>
                      <span className="tabular-nums text-zinc-200">
                        {Math.round(c.pct * 100)}%
                      </span>
                    </div>
                    <div
                      className="relative mt-1.5 h-2.5 w-full rounded-full bg-zinc-800"
                      role="progressbar"
                      aria-valuenow={Math.round(c.pct * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${t.title} progress`}
                    >
                      <div
                        className={`h-full rounded-full ${barTone}`}
                        style={{ width: `${c.pct * 100}%` }}
                      />
                      {!c.complete && c.expected !== null && (
                        <div
                          className="absolute -top-1 h-4 w-0.5 bg-white"
                          style={{ left: `${c.expected * 100}%` }}
                          title="Where progress should be today"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    {!c.complete && c.expected !== null && (
                      <p className="mt-1.5 text-xs text-zinc-500">
                        The white mark shows where progress should be today (
                        {Math.round(c.expected * 100)}%).
                      </p>
                    )}
                  </div>

                  {(isNew && onAcknowledge) || onOpen ? (
                    <div className="mt-4 flex flex-wrap justify-end gap-3">
                      {isNew && onAcknowledge && (
                        <button
                          type="button"
                          onClick={() => accept(t.id)}
                          disabled={busy === t.id}
                          className={btnPrimary}
                        >
                          {busy === t.id ? "Accepting…" : "Accept target"}
                        </button>
                      )}
                      {onOpen && (
                        <button
                          type="button"
                          onClick={() => onOpen(t.id)}
                          className={btnSecondary}
                        >
                          {OPEN_LABEL[t.type]}
                        </button>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
