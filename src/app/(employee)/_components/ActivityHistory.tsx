"use client";

import { useEffect, useMemo, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type ImportStatus =
  | "processing"
  | "completed"
  | "completed_with_errors"
  | "failed";

export type ImportEntry = {
  id: string;
  batchName: string;
  fileName?: string;
  dataSource?: string;
  /** ISO date-time */
  submittedAt: string;
  rows: number;
  accepted: number;
  rejected: number;
  status: ImportStatus;
};

export type CorrectionEntry = {
  id: string;
  batchName?: string;
  row: number;
  field: string;
  from: string;
  to: string;
  method: "edited" | "standardized";
  correctedBy?: string;
  /** ISO date-time */
  at: string;
  reason?: string;
};

export type ReviewDecision =
  | "accepted"
  | "rejected"
  | "merged"
  | "kept_separate"
  | "escalated";

export type ReviewEntry = {
  id: string;
  recordLabel: string;
  batchName?: string;
  decision: ReviewDecision;
  reviewer?: string;
  /** ISO date-time */
  at: string;
  note?: string;
};

/** Any other event you want on the timeline, e.g. "Target assigned" */
export type ExtraEvent = {
  id: string;
  at: string;
  title: string;
  detail?: string;
  actor?: string;
};

type Props = {
  imports?: ImportEntry[];
  corrections?: CorrectionEntry[];
  reviews?: ReviewEntry[];
  activity?: ExtraEvent[];
  initialTab?: Tab;
  pageSize?: number;
  onOpenImport?: (id: string) => void;
};

type Tab = "imports" | "corrections" | "reviews" | "timeline";
type EventKind = "import" | "correction" | "review" | "other";

type TimelineEvent = {
  id: string;
  kind: EventKind;
  at: string;
  title: string;
  detail?: string;
  actor?: string;
  tone: "good" | "warn" | "bad" | "neutral";
};

/* ---------------------------- Helpers ---------------------------- */

const NO_IMPORTS: ImportEntry[] = [];
const NO_CORRECTIONS: CorrectionEntry[] = [];
const NO_REVIEWS: ReviewEntry[] = [];
const NO_EXTRA: ExtraEvent[] = [];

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
const pad = (n: number) => String(n).padStart(2, "0");
const fmtNum = (n: number) => n.toLocaleString("en-IN");
const plural = (n: number, one: string, many: string) =>
  `${fmtNum(n)} ${n === 1 ? one : many}`;

/** Local time once the page has loaded; UTC date only before that, so server and browser agree */
function parts(iso: string, local: boolean) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return local
    ? {
        y: d.getFullYear(),
        mo: d.getMonth(),
        d: d.getDate(),
        h: d.getHours(),
        mi: d.getMinutes(),
      }
    : {
        y: d.getUTCFullYear(),
        mo: d.getUTCMonth(),
        d: d.getUTCDate(),
        h: d.getUTCHours(),
        mi: d.getUTCMinutes(),
      };
}
function fmtDate(iso: string, local: boolean, withTime = false) {
  const p = parts(iso, local);
  if (!p) return iso;
  const date = `${p.d} ${MONTHS[p.mo]} ${p.y}`;
  return withTime && local ? `${date}, ${pad(p.h)}:${pad(p.mi)}` : date;
}
function dayKey(iso: string, local: boolean) {
  const p = parts(iso, local);
  return p ? `${p.y}-${pad(p.mo + 1)}-${pad(p.d)}` : iso;
}

const TABS: { id: Tab; label: string }[] = [
  { id: "imports", label: "Imports" },
  { id: "corrections", label: "Corrections" },
  { id: "reviews", label: "Reviewed records" },
  { id: "timeline", label: "Activity timeline" },
];

const IMPORT_STATUS: Record<ImportStatus, { label: string; cls: string }> = {
  processing: { label: "Processing", cls: "bg-zinc-700/60 text-zinc-200" },
  completed: { label: "Completed", cls: "bg-orange-500/20 text-orange-300" },
  completed_with_errors: {
    label: "Completed with errors",
    cls: "bg-yellow-400/15 text-yellow-200",
  },
  failed: { label: "Failed", cls: "bg-red-500/15 text-red-300" },
};

const DECISION: Record<ReviewDecision, { label: string; cls: string }> = {
  accepted: { label: "Accepted", cls: "bg-orange-500/20 text-orange-300" },
  rejected: { label: "Rejected", cls: "bg-red-500/15 text-red-300" },
  merged: { label: "Merged", cls: "bg-zinc-700/60 text-zinc-100" },
  kept_separate: {
    label: "Kept separate",
    cls: "bg-zinc-700/60 text-zinc-100",
  },
  escalated: { label: "Escalated", cls: "bg-yellow-400/15 text-yellow-200" },
};

const KIND_LABEL: Record<EventKind, string> = {
  import: "Import",
  correction: "Correction",
  review: "Review",
  other: "Other",
};

const DOT: Record<TimelineEvent["tone"], string> = {
  good: "bg-orange-500",
  warn: "bg-yellow-400",
  bad: "bg-red-500",
  neutral: "bg-zinc-500",
};

const byNewest = <T extends { at: string }>(a: T, b: T) =>
  Date.parse(b.at) - Date.parse(a.at);

const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const fieldClass =
  "rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400";

/* --------------------------- Component --------------------------- */

export default function ActivityHistory({
  imports = NO_IMPORTS,
  corrections = NO_CORRECTIONS,
  reviews = NO_REVIEWS,
  activity = NO_EXTRA,
  initialTab = "imports",
  pageSize = 10,
  onOpenImport,
}: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [query, setQuery] = useState("");
  const [decisionFilter, setDecisionFilter] = useState<ReviewDecision | "all">(
    "all",
  );
  const [kindFilter, setKindFilter] = useState<EventKind | "all">("all");
  const [page, setPage] = useState(0);
  const [local, setLocal] = useState(false);

  // Switch to the browser's own time zone after the page loads
  useEffect(() => setLocal(true), []);

  const q = query.trim().toLowerCase();
  const matches = (...vals: (string | number | undefined)[]) =>
    !q ||
    vals.some((v) =>
      String(v ?? "")
        .toLowerCase()
        .includes(q),
    );

  /* ------------------------------ Data ------------------------------ */

  const events = useMemo<TimelineEvent[]>(() => {
    const list: TimelineEvent[] = [
      ...imports.map<TimelineEvent>((i) => ({
        id: `imp-${i.id}`,
        kind: "import",
        at: i.submittedAt,
        title: `Submitted ${i.batchName}`,
        detail:
          i.status === "failed"
            ? "The import failed."
            : i.status === "processing"
              ? `${plural(i.rows, "row", "rows")} are being processed.`
              : `${plural(i.rows, "row", "rows")}: ${fmtNum(i.accepted)} accepted, ${fmtNum(i.rejected)} rejected.`,
        tone:
          i.status === "failed"
            ? "bad"
            : i.status === "completed_with_errors"
              ? "warn"
              : i.status === "completed"
                ? "good"
                : "neutral",
      })),
      ...corrections.map<TimelineEvent>((c) => ({
        id: `cor-${c.id}`,
        kind: "correction",
        at: c.at,
        title: `${c.method === "standardized" ? "Standardized" : "Corrected"} ${c.field} on row ${c.row}`,
        detail: `${c.from || "(empty)"} to ${c.to || "(empty)"}${c.reason ? `. Reason: ${c.reason}` : ""}`,
        actor: c.correctedBy,
        tone: "neutral",
      })),
      ...reviews.map<TimelineEvent>((r) => ({
        id: `rev-${r.id}`,
        kind: "review",
        at: r.at,
        title: `${DECISION[r.decision].label}: ${r.recordLabel}`,
        detail: r.note,
        actor: r.reviewer,
        tone:
          r.decision === "accepted"
            ? "good"
            : r.decision === "rejected"
              ? "bad"
              : r.decision === "escalated"
                ? "warn"
                : "neutral",
      })),
      ...activity.map<TimelineEvent>((a) => ({
        id: `act-${a.id}`,
        kind: "other",
        at: a.at,
        title: a.title,
        detail: a.detail,
        actor: a.actor,
        tone: "neutral",
      })),
    ];
    return list.sort(byNewest);
  }, [imports, corrections, reviews, activity]);

  const fImports = useMemo(
    () =>
      [...imports]
        .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt))
        .filter((i) =>
          matches(
            i.batchName,
            i.fileName,
            i.dataSource,
            IMPORT_STATUS[i.status].label,
          ),
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [imports, q],
  );
  const fCorrections = useMemo(
    () =>
      [...corrections]
        .sort(byNewest)
        .filter((c) =>
          matches(
            c.batchName,
            c.field,
            c.from,
            c.to,
            c.correctedBy,
            c.reason,
            `row ${c.row}`,
          ),
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [corrections, q],
  );
  const fReviews = useMemo(
    () =>
      [...reviews]
        .sort(byNewest)
        .filter(
          (r) =>
            (decisionFilter === "all" || r.decision === decisionFilter) &&
            matches(
              r.recordLabel,
              r.batchName,
              r.reviewer,
              r.note,
              DECISION[r.decision].label,
            ),
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reviews, q, decisionFilter],
  );
  const fEvents = useMemo(
    () =>
      events.filter(
        (e) =>
          (kindFilter === "all" || e.kind === kindFilter) &&
          matches(e.title, e.detail, e.actor),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, q, kindFilter],
  );

  const activeList: unknown[] = {
    imports: fImports,
    corrections: fCorrections,
    reviews: fReviews,
    timeline: fEvents,
  }[tab];
  const pageCount = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const from = safePage * pageSize;
  const slice = <T,>(arr: T[]) => arr.slice(from, from + pageSize);

  const tabCount: Record<Tab, number> = {
    imports: imports.length,
    corrections: corrections.length,
    reviews: reviews.length,
    timeline: events.length,
  };

  /* ----------------------------- Summary ----------------------------- */

  const failed = imports.filter((i) => i.status === "failed").length;
  const withErrors = imports.filter(
    (i) => i.status === "completed_with_errors",
  ).length;
  const escalated = reviews.filter((r) => r.decision === "escalated").length;
  const acceptedReviews = reviews.filter(
    (r) => r.decision === "accepted",
  ).length;
  const acceptance =
    reviews.length > 0 ? acceptedReviews / reviews.length : null;

  // ---- Derive the "mode" of the UI from the data ----
  const mode: "empty" | "failed" | "attention" | "ok" =
    events.length === 0
      ? "empty"
      : failed > 0
        ? "failed"
        : withErrors > 0 || escalated > 0
          ? "attention"
          : "ok";

  const headline = {
    empty: "No activity yet",
    failed: `${plural(failed, "import", "imports")} failed`,
    attention:
      withErrors > 0
        ? `${plural(withErrors, "import", "imports")} finished with rejected rows`
        : `${plural(escalated, "record is", "records are")} escalated`,
    ok: "Your history is up to date",
  }[mode];

  const subline = {
    empty: "Imports, corrections and reviews will appear here as they happen.",
    failed: "Open the failed imports and resubmit them.",
    attention: "Check the rejected rows or follow up on escalated records.",
    ok: `Last activity: ${events[0] ? fmtDate(events[0].at, local, true) : ""}`,
  }[mode];

  const tone = {
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    failed: "border-red-500/50 bg-red-500/10 text-red-300",
    attention: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    ok: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  /* ----------------------------- Handlers ----------------------------- */

  const changeTab = (t: Tab) => {
    setTab(t);
    setPage(0);
  };

  function onTabKey(e: React.KeyboardEvent, idx: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(idx + step + TABS.length) % TABS.length].id;
    changeTab(next);
    document.getElementById(`history-tab-${next}`)?.focus();
  }

  const kindsPresent = (
    ["import", "correction", "review", "other"] as EventKind[]
  ).filter((k) => events.some((e) => e.kind === k));

  /* ------------------------------- UI ------------------------------- */

  const empty = (text: string) => (
    <p className="rounded-xl border border-zinc-800 px-4 py-8 text-center text-sm text-zinc-500">
      {text}
    </p>
  );

  return (
    <section
      aria-label="Activity history"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      <div className={`rounded-xl border px-5 py-4 ${tone}`} role="status">
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{subline}</p>
      </div>

      {mode !== "empty" && (
        <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            {
              label: "Imports",
              value: fmtNum(imports.length),
              cls: "text-white",
            },
            {
              label: "Corrections",
              value: fmtNum(corrections.length),
              cls: "text-white",
            },
            {
              label: "Reviewed records",
              value: fmtNum(reviews.length),
              cls: "text-white",
            },
            {
              label: "Reviewer acceptance",
              value:
                acceptance === null ? "-" : `${Math.round(acceptance * 100)}%`,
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
      )}

      {mode !== "empty" && (
        <div className="mt-8 flex flex-1 flex-col">
          {/* Tabs */}
          <div
            role="tablist"
            aria-label="History views"
            className="flex flex-wrap gap-1 border-b border-zinc-800"
          >
            {TABS.map((t, idx) => {
              const on = tab === t.id;
              return (
                <button
                  key={t.id}
                  id={`history-tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`history-panel-${t.id}`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => changeTab(t.id)}
                  onKeyDown={(e) => onTabKey(e, idx)}
                  className={`-mb-px border-b-2 px-4 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400 ${
                    on
                      ? "border-orange-500 font-semibold text-white"
                      : "border-transparent text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {t.label}
                  <span
                    className={`ml-2 rounded px-1.5 py-0.5 text-xs tabular-nums ${on ? "bg-orange-500/20 text-orange-300" : "bg-zinc-800 text-zinc-400"}`}
                  >
                    {fmtNum(tabCount[t.id])}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Controls */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="min-w-[14rem] flex-1">
              <label htmlFor="history-search" className="sr-only">
                Search this view
              </label>
              <input
                id="history-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search this view"
                className={`${fieldClass} w-full`}
              />
            </div>

            {tab === "reviews" && (
              <div>
                <label htmlFor="history-decision" className="sr-only">
                  Filter by decision
                </label>
                <select
                  id="history-decision"
                  value={decisionFilter}
                  onChange={(e) => {
                    setDecisionFilter(e.target.value as ReviewDecision | "all");
                    setPage(0);
                  }}
                  className={fieldClass}
                >
                  <option value="all">All decisions</option>
                  {(Object.keys(DECISION) as ReviewDecision[]).map((d) => (
                    <option key={d} value={d}>
                      {DECISION[d].label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {tab === "timeline" && kindsPresent.length > 1 && (
              <div
                role="group"
                aria-label="Filter by type"
                className="flex overflow-hidden rounded-md border border-zinc-700 text-xs"
              >
                {(["all", ...kindsPresent] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={kindFilter === k}
                    onClick={() => {
                      setKindFilter(k);
                      setPage(0);
                    }}
                    className={`px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400 ${
                      kindFilter === k
                        ? "bg-orange-500 font-semibold text-black"
                        : "text-zinc-300 hover:bg-zinc-900"
                    }`}
                  >
                    {k === "all" ? "All" : KIND_LABEL[k]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Panel */}
          <div
            id={`history-panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`history-tab-${tab}`}
            className="mt-4"
          >
            {tab === "imports" &&
              (fImports.length === 0 ? (
                empty(
                  imports.length === 0
                    ? "No imports yet."
                    : "No imports match your search.",
                )
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-800">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-zinc-900 text-xs text-zinc-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Batch</th>
                        <th className="px-4 py-2.5 font-medium">Data source</th>
                        <th className="px-4 py-2.5 font-medium">Submitted</th>
                        <th className="px-4 py-2.5 font-medium">Rows</th>
                        <th className="px-4 py-2.5 font-medium">Result</th>
                        <th className="px-4 py-2.5 font-medium">Status</th>
                        {onOpenImport && (
                          <th className="px-4 py-2.5">
                            <span className="sr-only">Actions</span>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {slice(fImports).map((i) => {
                        const acc =
                          i.rows > 0 ? (i.accepted / i.rows) * 100 : 0;
                        const rej =
                          i.rows > 0 ? (i.rejected / i.rows) * 100 : 0;
                        const st = IMPORT_STATUS[i.status];
                        return (
                          <tr key={i.id} className="align-middle">
                            <td className="px-4 py-3">
                              <span className="block font-medium text-white">
                                {i.batchName}
                              </span>
                              {i.fileName && (
                                <span className="block text-xs text-zinc-500">
                                  {i.fileName}
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                              {i.dataSource ?? "-"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                              {fmtDate(i.submittedAt, local, true)}
                            </td>
                            <td className="px-4 py-3 tabular-nums text-zinc-200">
                              {fmtNum(i.rows)}
                            </td>
                            <td className="min-w-[12rem] px-4 py-3">
                              {i.status === "processing" ||
                              i.status === "failed" ? (
                                <span className="text-xs text-zinc-500">
                                  {i.status === "failed"
                                    ? "No rows imported"
                                    : "Waiting for results"}
                                </span>
                              ) : (
                                <>
                                  <div
                                    className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-800"
                                    role="img"
                                    aria-label={`${i.accepted} accepted, ${i.rejected} rejected`}
                                  >
                                    <div
                                      className="bg-orange-500"
                                      style={{ width: `${acc}%` }}
                                    />
                                    <div
                                      className="bg-red-500"
                                      style={{ width: `${rej}%` }}
                                    />
                                  </div>
                                  <span className="mt-1 block text-xs text-zinc-400">
                                    {fmtNum(i.accepted)} accepted,{" "}
                                    {fmtNum(i.rejected)} rejected
                                  </span>
                                </>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className={`rounded px-2 py-0.5 text-xs font-medium ${st.cls}`}
                              >
                                {st.label}
                              </span>
                            </td>
                            {onOpenImport && (
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => onOpenImport(i.id)}
                                  aria-label={`View ${i.batchName}`}
                                  className="rounded-md px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                                >
                                  View
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}

            {tab === "corrections" &&
              (fCorrections.length === 0 ? (
                empty(
                  corrections.length === 0
                    ? "No corrections recorded yet."
                    : "No corrections match your search.",
                )
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-800">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-zinc-900 text-xs text-zinc-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">When</th>
                        <th className="px-4 py-2.5 font-medium">Batch</th>
                        <th className="px-4 py-2.5 font-medium">Row</th>
                        <th className="px-4 py-2.5 font-medium">Field</th>
                        <th className="px-4 py-2.5 font-medium">Change</th>
                        <th className="px-4 py-2.5 font-medium">Method</th>
                        <th className="px-4 py-2.5 font-medium">By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {slice(fCorrections).map((c) => (
                        <tr key={c.id}>
                          <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                            {fmtDate(c.at, local, true)}
                          </td>
                          <td className="px-4 py-3 text-zinc-300">
                            {c.batchName ?? "-"}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-white">
                            {c.row}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-zinc-200">
                            {c.field}
                          </td>
                          <td className="max-w-[18rem] px-4 py-3 text-xs">
                            <span className="text-zinc-500 line-through">
                              {c.from || "(empty)"}
                            </span>
                            <span className="mx-2 text-zinc-600">to</span>
                            <span className="text-orange-300">
                              {c.to || "(empty)"}
                            </span>
                            {c.reason && (
                              <span className="mt-0.5 block text-zinc-500">
                                {c.reason}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`rounded px-2 py-0.5 text-xs font-medium ${c.method === "standardized" ? "bg-orange-500/20 text-orange-300" : "bg-zinc-700/60 text-zinc-300"}`}
                            >
                              {c.method === "standardized"
                                ? "Standardized"
                                : "Edited"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-zinc-400">
                            {c.correctedBy ?? "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

            {tab === "reviews" &&
              (fReviews.length === 0 ? (
                empty(
                  reviews.length === 0
                    ? "No records reviewed yet."
                    : "No reviewed records match your filters.",
                )
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-800">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-zinc-900 text-xs text-zinc-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Record</th>
                        <th className="px-4 py-2.5 font-medium">Decision</th>
                        <th className="px-4 py-2.5 font-medium">Reviewer</th>
                        <th className="px-4 py-2.5 font-medium">When</th>
                        <th className="px-4 py-2.5 font-medium">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {slice(fReviews).map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3">
                            <span className="block font-medium text-white">
                              {r.recordLabel}
                            </span>
                            {r.batchName && (
                              <span className="block text-xs text-zinc-500">
                                {r.batchName}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`rounded px-2 py-0.5 text-xs font-medium ${DECISION[r.decision].cls}`}
                            >
                              {DECISION[r.decision].label}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                            {r.reviewer ?? "-"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                            {fmtDate(r.at, local, true)}
                          </td>
                          <td className="max-w-[20rem] px-4 py-3 text-zinc-400">
                            {r.note ?? "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

            {tab === "timeline" &&
              (fEvents.length === 0 ? (
                empty(
                  events.length === 0
                    ? "No activity yet."
                    : "No activity matches your filters.",
                )
              ) : (
                <ol className="space-y-6">
                  {Object.entries(
                    slice(fEvents).reduce<Record<string, TimelineEvent[]>>(
                      (groups, e) => {
                        (groups[dayKey(e.at, local)] ??= []).push(e);
                        return groups;
                      },
                      {},
                    ),
                  ).map(([day, list]) => (
                    <li key={day}>
                      <p className="text-sm font-semibold text-white">
                        {fmtDate(list[0].at, local)}
                      </p>
                      <ol className="mt-3 space-y-4 border-l border-zinc-800 pl-5">
                        {list.map((e) => (
                          <li key={e.id} className="relative">
                            <span
                              className={`absolute -left-[1.62rem] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-black ${DOT[e.tone]}`}
                              aria-hidden="true"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] font-medium text-zinc-300">
                                {KIND_LABEL[e.kind]}
                              </span>
                              <p className="text-sm font-medium text-white">
                                {e.title}
                              </p>
                            </div>
                            {e.detail && (
                              <p className="mt-0.5 text-sm text-zinc-400">
                                {e.detail}
                              </p>
                            )}
                            <p className="mt-0.5 text-xs text-zinc-500">
                              {local
                                ? fmtDate(e.at, true, true).split(", ")[1]
                                : ""}
                              {e.actor ? `${local ? ", " : ""}${e.actor}` : ""}
                            </p>
                          </li>
                        ))}
                      </ol>
                    </li>
                  ))}
                </ol>
              ))}
          </div>

          {/* Pagination */}
          {activeList.length > pageSize && (
            <div className="mt-4 flex items-center justify-between text-xs text-zinc-400">
              <span>
                Showing {from + 1}–
                {Math.min(activeList.length, from + pageSize)} of{" "}
                {fmtNum(activeList.length)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className={btnSecondary}
                  disabled={safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className={btnSecondary}
                  disabled={safePage >= pageCount - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
