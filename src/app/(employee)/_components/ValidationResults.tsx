"use client";

import { useMemo, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type IssueType = "missing_required" | "invalid_format" | "other";

export type ValidationIssue = {
  id: string;
  /** Row number as the user sees it in their file (header = row 1, first data row = 2) */
  row: number;
  field: string;
  type: IssueType;
  /** The value found in the file (empty for missing fields) */
  value?: string;
  /** What the problem is, in plain language */
  message: string;
  /** e.g. "DD/MM/YYYY" or "15-character GSTIN" */
  expected?: string;
};

export type ValidationResult = {
  totalRows: number;
  /** Optional. Derived from issues when omitted. */
  acceptedRows?: number;
  /** Optional. Derived from issues when omitted. */
  rejectedRows?: number;
  issues: ValidationIssue[];
};

type Props = {
  result: ValidationResult;
  /** Called when the person clicks "Import accepted rows". Button is hidden when omitted. */
  onImportAccepted?: () => void;
  /** Called when the person clicks "Fix file and re-upload". Button is hidden when omitted. */
  onReupload?: () => void;
  /** Override the built-in CSV error report download */
  onDownloadReport?: (issues: ValidationIssue[]) => void;
  pageSize?: number;
};

const TYPE_LABEL: Record<IssueType, string> = {
  missing_required: "Missing required",
  invalid_format: "Invalid format",
  other: "Other",
};

const TYPE_BADGE: Record<IssueType, string> = {
  missing_required: "bg-red-500/15 text-red-300",
  invalid_format: "bg-yellow-400/15 text-yellow-200",
  other: "bg-zinc-700/50 text-zinc-300",
};

/* ---------------------------- Helpers ---------------------------- */

function countByField(issues: ValidationIssue[], type: IssueType) {
  const map = new Map<string, number>();
  for (const i of issues)
    if (i.type === type) map.set(i.field, (map.get(i.field) ?? 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

function downloadCsv(issues: ValidationIssue[]) {
  const esc = (v: string | number | undefined) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["Row", "Field", "Issue", "Value", "Message", "Expected"]
      .map(esc)
      .join(","),
    ...issues.map((i) =>
      [i.row, i.field, TYPE_LABEL[i.type], i.value, i.message, i.expected]
        .map(esc)
        .join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "import-error-report.csv";
  a.click();
  URL.revokeObjectURL(url);
}

const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";

/* --------------------------- Component --------------------------- */

export default function ValidationResults({
  result,
  onImportAccepted,
  onReupload,
  onDownloadReport,
  pageSize = 10,
}: Props) {
  const { totalRows, issues } = result;

  const rowsWithIssues = useMemo(
    () => new Set(issues.map((i) => i.row)).size,
    [issues],
  );
  const rejected = result.rejectedRows ?? rowsWithIssues;
  const accepted = result.acceptedRows ?? Math.max(0, totalRows - rejected);

  const missingByField = useMemo(
    () => countByField(issues, "missing_required"),
    [issues],
  );
  const invalidByField = useMemo(
    () => countByField(issues, "invalid_format"),
    [issues],
  );
  const missingCount = missingByField.reduce((a, [, n]) => a + n, 0);
  const invalidCount = invalidByField.reduce((a, [, n]) => a + n, 0);

  const [typeFilter, setTypeFilter] = useState<IssueType | "all">("all");
  const [fieldFilter, setFieldFilter] = useState<string>("all");
  const [page, setPage] = useState(0);

  const fields = useMemo(
    () => [...new Set(issues.map((i) => i.field))].sort(),
    [issues],
  );
  const typesPresent = useMemo(
    () => [...new Set(issues.map((i) => i.type))],
    [issues],
  );

  const filtered = useMemo(
    () =>
      issues
        .filter(
          (i) =>
            (typeFilter === "all" || i.type === typeFilter) &&
            (fieldFilter === "all" || i.field === fieldFilter),
        )
        .sort((a, b) => a.row - b.row),
    [issues, typeFilter, fieldFilter],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );

  // ---- Derive the "mode" of the UI from the data ----
  const mode: "empty" | "allRejected" | "partial" | "clean" =
    totalRows === 0
      ? "empty"
      : accepted === 0
        ? "allRejected"
        : rejected > 0
          ? "partial"
          : "clean";

  const headline = {
    empty: "No rows to validate",
    allRejected: "No rows can be imported",
    partial: `${rejected} of ${totalRows} rows were rejected`,
    clean: `All ${totalRows} rows passed validation`,
  }[mode];

  const subline = {
    empty: "Upload a file with at least one data row.",
    allRejected:
      "Every row has at least one error. Fix the file and upload it again.",
    partial: `${accepted} ${accepted === 1 ? "row is" : "rows are"} ready to import. Fix the errors below and re-upload to include the rest.`,
    clean: "Nothing needs fixing. You can import the batch.",
  }[mode];

  const tone = {
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    allRejected: "border-red-500/50 bg-red-500/10 text-red-300",
    partial: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    clean: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  const pct = (n: number) => (totalRows > 0 ? (n / totalRows) * 100 : 0);

  function selectField(type: IssueType, field: string) {
    setTypeFilter(type);
    setFieldFilter(field);
    setPage(0);
  }

  function handleDownload() {
    if (onDownloadReport) onDownloadReport(issues);
    else downloadCsv(issues);
  }

  /* ------------------------------ UI ------------------------------ */

  return (
    <section
      aria-label="Validation results"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      {/* Banner */}
      <div
        className={`rounded-xl border px-5 py-4 ${tone}`}
        role={mode === "allRejected" ? "alert" : "status"}
      >
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{subline}</p>
      </div>

      {mode !== "empty" && (
        <>
          {/* Counts */}
          <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total rows", value: totalRows, cls: "text-white" },
              { label: "Accepted", value: accepted, cls: "text-orange-400" },
              {
                label: "Rejected",
                value: rejected,
                cls: rejected > 0 ? "text-red-400" : "text-white",
              },
              {
                label: "Total issues",
                value: issues.length,
                cls: "text-white",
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

          <div
            className="mt-5 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
            role="img"
            aria-label={`${accepted} accepted, ${rejected} rejected`}
          >
            <div
              className="bg-orange-500"
              style={{ width: `${pct(accepted)}%` }}
            />
            <div
              className="bg-red-500"
              style={{ width: `${pct(rejected)}%` }}
            />
          </div>
          <ul className="mt-2 flex gap-5 text-xs text-zinc-400">
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              Accepted
            </li>
            {rejected > 0 && (
              <li className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Rejected
              </li>
            )}
          </ul>
        </>
      )}

      {/* Breakdown by field: each block only appears when it has data */}
      {(missingCount > 0 || invalidCount > 0) && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {missingCount > 0 && (
            <div>
              <h3 className="text-base font-semibold text-white">
                Missing required fields{" "}
                <span className="ml-1 text-sm font-normal text-zinc-400">
                  ({missingCount})
                </span>
              </h3>
              <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-red-500/40">
                {missingByField.map(([field, n]) => (
                  <li key={field}>
                    <button
                      type="button"
                      onClick={() => selectField("missing_required", field)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400"
                    >
                      <span className="text-white">{field}</span>
                      <span className="text-red-300">
                        {n} {n === 1 ? "row" : "rows"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {invalidCount > 0 && (
            <div>
              <h3 className="text-base font-semibold text-white">
                Invalid formats{" "}
                <span className="ml-1 text-sm font-normal text-zinc-400">
                  ({invalidCount})
                </span>
              </h3>
              <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-yellow-400/40">
                {invalidByField.map(([field, n]) => (
                  <li key={field}>
                    <button
                      type="button"
                      onClick={() => selectField("invalid_format", field)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400"
                    >
                      <span className="text-white">{field}</span>
                      <span className="text-yellow-200">
                        {n} {n === 1 ? "row" : "rows"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Row-level errors */}
      {issues.length > 0 && (
        <div className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="text-base font-semibold text-white">
              Row-level errors
            </h3>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="Filter by issue type"
                className="flex overflow-hidden rounded-md border border-zinc-700 text-xs"
              >
                {(["all", ...typesPresent] as const).map((t) => {
                  const active = typeFilter === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setTypeFilter(t);
                        setPage(0);
                      }}
                      className={`px-3 py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400 ${
                        active
                          ? "bg-orange-500 font-semibold text-black"
                          : "text-zinc-300 hover:bg-zinc-900"
                      }`}
                    >
                      {t === "all" ? "All" : TYPE_LABEL[t]}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-400">
                Field
                <select
                  value={fieldFilter}
                  onChange={(e) => {
                    setFieldFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                >
                  <option value="all">All fields</option>
                  {fields.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-800">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-zinc-900 text-xs text-zinc-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Row</th>
                  <th className="px-4 py-2.5 font-medium">Field</th>
                  <th className="px-4 py-2.5 font-medium">Issue</th>
                  <th className="px-4 py-2.5 font-medium">Value in file</th>
                  <th className="px-4 py-2.5 font-medium">What to fix</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {visible.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-zinc-500"
                    >
                      No errors match these filters.
                    </td>
                  </tr>
                )}
                {visible.map((i) => (
                  <tr key={i.id}>
                    <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums text-white">
                      {i.row}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-zinc-200">
                      {i.field}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${TYPE_BADGE[i.type]}`}
                      >
                        {TYPE_LABEL[i.type]}
                      </span>
                    </td>
                    <td className="max-w-[12rem] truncate px-4 py-3 font-mono text-xs text-zinc-300">
                      {i.value ? (
                        i.value
                      ) : (
                        <span className="font-sans italic text-zinc-500">
                          (empty)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-300">
                      {i.message}
                      {i.expected && (
                        <span className="mt-0.5 block text-xs text-zinc-500">
                          Expected: {i.expected}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length > pageSize && (
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
              <span>
                Showing {safePage * pageSize + 1}–
                {Math.min(filtered.length, (safePage + 1) * pageSize)} of{" "}
                {filtered.length}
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

      {/* Actions */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-5">
        <div className="flex flex-wrap gap-3">
          {issues.length > 0 && (
            <button
              type="button"
              onClick={handleDownload}
              className={btnSecondary}
            >
              Download error report
            </button>
          )}
          {onReupload && mode !== "clean" && (
            <button type="button" onClick={onReupload} className={btnSecondary}>
              Fix file and re-upload
            </button>
          )}
        </div>

        {onImportAccepted && (
          <button
            type="button"
            onClick={onImportAccepted}
            disabled={accepted === 0}
            className={btnPrimary}
          >
            {accepted === 0
              ? "No rows to import"
              : `Import ${accepted} accepted ${accepted === 1 ? "row" : "rows"}`}
          </button>
        )}
      </div>
    </section>
  );
}
