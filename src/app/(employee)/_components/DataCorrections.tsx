"use client";

import { useMemo, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type StandardizeRule =
  | "trim"
  | "uppercase"
  | "lowercase"
  | "titlecase"
  | "digitsOnly"
  | "dateDMY";

export type CorrectionField = {
  key: string;
  label: string;
  /** Only permitted fields can be edited or standardized. Others are shown locked. */
  permitted?: boolean;
  required?: boolean;
  /** Renders a dropdown of allowed values */
  options?: string[];
  pattern?: RegExp;
  patternMessage?: string;
  /** Rules applied in order when the person clicks "Standardize" */
  standardize?: StandardizeRule[];
  /** Variant spellings mapped to the approved value, e.g. { "hr dept": "HR" } (keys lowercase) */
  synonyms?: Record<string, string>;
};

export type CorrectionRow = {
  id: string;
  /** Row number as it appears in the person's file */
  row: number;
  values: Record<string, string>;
  /** Optional messages from your server validation, shown until the value is changed */
  issues?: Record<string, string>;
};

export type CorrectionRecord = {
  id: string;
  rowId: string;
  row: number;
  field: string;
  fieldLabel: string;
  from: string;
  to: string;
  method: "edited" | "standardized";
  correctedBy?: string;
  at: string;
};

export type CorrectionSavePayload = {
  reason: string;
  corrections: CorrectionRecord[];
  /** Only the rows that changed, with their corrected values */
  rows: { id: string; row: number; values: Record<string, string> }[];
};

type Props = {
  fields: CorrectionField[];
  rows: CorrectionRow[];
  correctedBy?: string;
  onSave?: (payload: CorrectionSavePayload) => Promise<void>;
  pageSize?: number;
};

/* ---------------------------- Helpers ---------------------------- */

const RULE_LABEL: Record<StandardizeRule, string> = {
  trim: "Trim spaces",
  uppercase: "UPPERCASE",
  lowercase: "lowercase",
  titlecase: "Title Case",
  digitsOnly: "Digits only",
  dateDMY: "Date as DD/MM/YYYY",
};

const pad = (n: number) => String(n).padStart(2, "0");

function toDMY(v: string): string {
  const m = v.trim().match(/^(\d{1,4})[/\-.](\d{1,2})[/\-.](\d{1,4})$/);
  if (!m) return v;
  const [, a, b, c] = m;
  let d: number, mo: number, y: number;
  if (a.length === 4) {
    y = +a;
    mo = +b;
    d = +c;
  } else if (c.length === 4) {
    d = +a;
    mo = +b;
    y = +c;
  } // day first
  else return v;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d)
    return v;
  return `${pad(d)}/${pad(mo)}/${y}`;
}

const RULES: Record<StandardizeRule, (v: string) => string> = {
  trim: (v) => v.replace(/\s+/g, " ").trim(),
  uppercase: (v) => v.toUpperCase(),
  lowercase: (v) => v.toLowerCase(),
  titlecase: (v) => v.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  digitsOnly: (v) => v.replace(/\D/g, ""),
  dateDMY: toDMY,
};

function standardizeValue(field: CorrectionField, value: string): string {
  let out = value;
  for (const rule of field.standardize ?? []) out = RULES[rule](out);
  const mapped = field.synonyms?.[out.trim().toLowerCase()];
  return mapped ?? out;
}

function hasStandardizers(f: CorrectionField) {
  return (
    !!f.permitted &&
    ((f.standardize?.length ?? 0) > 0 ||
      Object.keys(f.synonyms ?? {}).length > 0)
  );
}

function issueFor(
  field: CorrectionField,
  value: string,
  serverMsg?: string,
  unchanged?: boolean,
): string | null {
  const v = value.trim();
  if (field.required && !v) return `${field.label} is required.`;
  if (v && field.options && !field.options.includes(value))
    return "Choose one of the allowed values.";
  if (v && field.pattern && !field.pattern.test(value))
    return field.patternMessage ?? "Value is in the wrong format.";
  if (unchanged && serverMsg) return serverMsg;
  return null;
}

const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const inputClass =
  "w-full min-w-[9rem] rounded-md border bg-zinc-950 px-2.5 py-1.5 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400";

/* --------------------------- Component --------------------------- */

export default function DataCorrections({
  fields,
  rows,
  correctedBy,
  onSave,
  pageSize = 8,
}: Props) {
  const rowsById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const fieldsByKey = useMemo(
    () => new Map(fields.map((f) => [f.key, f])),
    [fields],
  );

  const [values, setValues] = useState<Record<string, Record<string, string>>>(
    () => Object.fromEntries(rows.map((r) => [r.id, { ...r.values }])),
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [log, setLog] = useState<Record<string, CorrectionRecord>>({});
  const [reason, setReason] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const cellKey = (rowId: string, key: string) => `${rowId}:${key}`;
  const current = (rowId: string, key: string) => values[rowId]?.[key] ?? "";

  /* ----------------------------- Actions ----------------------------- */

  function applyChange(
    rowId: string,
    fieldKey: string,
    to: string,
    method: CorrectionRecord["method"],
  ) {
    const row = rowsById.get(rowId);
    const field = fieldsByKey.get(fieldKey);
    if (!row || !field || !field.permitted) return;
    const original = row.values[fieldKey] ?? "";

    setValues((prev) => ({
      ...prev,
      [rowId]: { ...prev[rowId], [fieldKey]: to },
    }));
    setLog((prev) => {
      const next = { ...prev };
      const k = cellKey(rowId, fieldKey);
      if (to === original)
        delete next[k]; // back to the original: nothing to record
      else
        next[k] = {
          id: k,
          rowId,
          row: row.row,
          field: fieldKey,
          fieldLabel: field.label,
          from: original,
          to,
          method,
          correctedBy,
          at: new Date().toISOString(),
        };
      return next;
    });
    if (status === "saved" || status === "error") setStatus("idle");
  }

  function commitDraft(rowId: string, fieldKey: string) {
    const k = cellKey(rowId, fieldKey);
    const draft = drafts[k];
    if (draft === undefined) return;
    if (draft !== current(rowId, fieldKey))
      applyChange(rowId, fieldKey, draft, "edited");
    setDrafts((d) => {
      const n = { ...d };
      delete n[k];
      return n;
    });
  }

  function standardizeFields(keys: string[]) {
    for (const key of keys) {
      const field = fieldsByKey.get(key);
      if (!field) continue;
      for (const r of rows) {
        const cur = current(r.id, key);
        const next = standardizeValue(field, cur);
        if (next !== cur) applyChange(r.id, key, next, "standardized");
      }
    }
  }

  function undo(record: CorrectionRecord) {
    applyChange(record.rowId, record.field, record.from, "edited");
  }

  function discardAll() {
    setValues(Object.fromEntries(rows.map((r) => [r.id, { ...r.values }])));
    setLog({});
    setDrafts({});
    setStatus("idle");
  }

  async function save() {
    const corrections = Object.values(log).sort((a, b) => a.row - b.row);
    const changedRowIds = [...new Set(corrections.map((c) => c.rowId))];
    setStatus("saving");
    setSaveError(null);
    try {
      await onSave?.({
        reason: reason.trim(),
        corrections,
        rows: changedRowIds.map((id) => ({
          id,
          row: rowsById.get(id)!.row,
          values: values[id],
        })),
      });
      setStatus("saved");
    } catch (e) {
      setSaveError(
        e instanceof Error
          ? e.message
          : "Corrections could not be saved. Try again.",
      );
      setStatus("error");
    }
  }

  /* ----------------------------- Derived ----------------------------- */

  const corrections = useMemo(
    () => Object.values(log).sort((a, b) => a.row - b.row),
    [log],
  );

  const rowIssues = (r: CorrectionRow) =>
    fields
      .map((f) => {
        const v = current(r.id, f.key);
        const msg = issueFor(
          f,
          v,
          r.issues?.[f.key],
          v === (r.values[f.key] ?? ""),
        );
        return msg ? { field: f, msg } : null;
      })
      .filter((x): x is { field: CorrectionField; msg: string } => x !== null);

  const initialPermittedIssues = useMemo(() => {
    let n = 0;
    for (const r of rows)
      for (const f of fields)
        if (
          f.permitted &&
          issueFor(f, r.values[f.key] ?? "", r.issues?.[f.key], true)
        )
          n++;
    return n;
  }, [rows, fields]);

  let openIssues = 0;
  let lockedIssues = 0;
  for (const r of rows)
    for (const i of rowIssues(r))
      i.field.permitted ? openIssues++ : lockedIssues++;
  const resolved = Math.max(0, initialPermittedIssues - openIssues);

  const standardizePlan = fields.filter(hasStandardizers).map((f) => ({
    field: f,
    changes: rows.filter(
      (r) => standardizeValue(f, current(r.id, f.key)) !== current(r.id, f.key),
    ).length,
  }));
  const totalStandardizeChanges = standardizePlan.reduce(
    (a, p) => a + p.changes,
    0,
  );

  const visibleRows = onlyOpen
    ? rows.filter((r) => rowIssues(r).length > 0)
    : rows;
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = visibleRows.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );

  const hasLocked = fields.some((f) => !f.permitted);
  const nothingToCorrect =
    rows.length === 0 ||
    (initialPermittedIssues === 0 &&
      lockedIssues === 0 &&
      corrections.length === 0);

  const mode: "empty" | "open" | "locked" | "done" = nothingToCorrect
    ? "empty"
    : openIssues > 0
      ? "open"
      : lockedIssues > 0
        ? "locked"
        : "done";

  const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;

  const headline = {
    empty: "Nothing to correct",
    open: `${plural(openIssues, "issue still needs", "issues still need")} correction`,
    locked: `${plural(lockedIssues, "issue", "issues")} can't be corrected here`,
    done: "All correctable issues are fixed",
  }[mode];

  const subline = {
    empty: "Rows with errors will appear here.",
    open: `${resolved} fixed so far. ${plural(corrections.length, "correction", "corrections")} recorded.`,
    locked:
      "These are in locked fields. Fix them in the source file and upload it again.",
    done:
      status === "saved"
        ? `${plural(corrections.length, "correction was", "corrections were")} saved.`
        : `${plural(corrections.length, "correction is", "corrections are")} ready to save.`,
  }[mode];

  const tone = {
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    open: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    locked: "border-red-500/50 bg-red-500/10 text-red-300",
    done: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  const canSave =
    corrections.length > 0 && reason.trim().length > 0 && status !== "saving";

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Correct data"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      <div className={`rounded-xl border px-5 py-4 ${tone}`} role="status">
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{subline}</p>
      </div>

      {mode !== "empty" && (
        <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: "Rows to review", value: rows.length, cls: "text-white" },
            {
              label: "Open issues",
              value: openIssues + lockedIssues,
              cls:
                openIssues + lockedIssues > 0
                  ? "text-yellow-300"
                  : "text-white",
            },
            { label: "Fixed", value: resolved, cls: "text-orange-400" },
            {
              label: "Corrections recorded",
              value: corrections.length,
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
      )}

      {/* Standardize values: only shown when at least one field has standardizing rules */}
      {standardizePlan.length > 0 && (
        <div className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-white">
              Standardize values
            </h3>
            <button
              type="button"
              disabled={totalStandardizeChanges === 0}
              onClick={() =>
                standardizeFields(standardizePlan.map((p) => p.field.key))
              }
              className={btnSecondary}
            >
              {totalStandardizeChanges === 0
                ? "Everything is standardized"
                : `Standardize all (${totalStandardizeChanges})`}
            </button>
          </div>
          <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-zinc-800">
            {standardizePlan.map(({ field, changes }) => (
              <li
                key={field.key}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">
                    {field.label}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {[
                      ...(field.standardize ?? []).map((r) => RULE_LABEL[r]),
                      ...(field.synonyms ? ["Approved spellings"] : []),
                    ].join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs ${changes > 0 ? "text-orange-300" : "text-zinc-500"}`}
                  >
                    {changes > 0
                      ? `${plural(changes, "value", "values")} will change`
                      : "No changes needed"}
                  </span>
                  <button
                    type="button"
                    disabled={changes === 0}
                    onClick={() => standardizeFields([field.key])}
                    className={btnSecondary}
                  >
                    Apply
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Rows */}
      {rows.length > 0 && (
        <div className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-white">
              Rows to correct
            </h3>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={onlyOpen}
                onChange={(e) => {
                  setOnlyOpen(e.target.checked);
                  setPage(0);
                }}
                className="h-4 w-4 accent-orange-500"
              />
              Show only rows with open issues
            </label>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-800">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-zinc-900 text-xs text-zinc-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Row</th>
                  {fields.map((f) => (
                    <th
                      key={f.key}
                      className="whitespace-nowrap px-4 py-2.5 font-medium"
                    >
                      {f.label}
                      {!f.permitted && (
                        <span className="ml-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-400">
                          Locked
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {pageRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={fields.length + 1}
                      className="px-4 py-6 text-center text-zinc-500"
                    >
                      No rows have open issues.
                    </td>
                  </tr>
                )}
                {pageRows.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums text-white">
                      {r.row}
                    </td>
                    {fields.map((f) => {
                      const k = cellKey(r.id, f.key);
                      const val = current(r.id, f.key);
                      const original = r.values[f.key] ?? "";
                      const msg = issueFor(
                        f,
                        val,
                        r.issues?.[f.key],
                        val === original,
                      );
                      const changed = val !== original;

                      if (!f.permitted) {
                        return (
                          <td key={f.key} className="px-4 py-3 text-zinc-400">
                            {val || (
                              <span className="italic text-zinc-600">
                                (empty)
                              </span>
                            )}
                            {msg && (
                              <span className="mt-1 block text-xs text-red-400">
                                {msg}
                              </span>
                            )}
                          </td>
                        );
                      }

                      const border = msg
                        ? "border-red-500/70"
                        : changed
                          ? "border-orange-500"
                          : "border-zinc-700";
                      const label = `${f.label} for row ${r.row}`;
                      return (
                        <td key={f.key} className="px-4 py-3">
                          {f.options ? (
                            <select
                              aria-label={label}
                              aria-invalid={!!msg}
                              value={val}
                              onChange={(e) =>
                                applyChange(
                                  r.id,
                                  f.key,
                                  e.target.value,
                                  "edited",
                                )
                              }
                              className={`${inputClass} ${border}`}
                            >
                              <option value="">Select a value</option>
                              {/* keep an unrecognised original visible so it can be seen before it is replaced */}
                              {val && !f.options.includes(val) && (
                                <option value={val}>{val}</option>
                              )}
                              {f.options.map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              aria-label={label}
                              aria-invalid={!!msg}
                              value={drafts[k] ?? val}
                              onChange={(e) =>
                                setDrafts((d) => ({
                                  ...d,
                                  [k]: e.target.value,
                                }))
                              }
                              onBlur={() => commitDraft(r.id, f.key)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter")
                                  (e.target as HTMLInputElement).blur();
                              }}
                              className={`${inputClass} ${border}`}
                            />
                          )}
                          {msg && (
                            <span className="mt-1 block text-xs text-red-400">
                              {msg}
                            </span>
                          )}
                          {changed && !msg && (
                            <span className="mt-1 block truncate text-xs text-zinc-500">
                              Was: {original || "(empty)"}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {visibleRows.length > pageSize && (
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
              <span>
                Showing {safePage * pageSize + 1}–
                {Math.min(visibleRows.length, (safePage + 1) * pageSize)} of{" "}
                {visibleRows.length}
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

          {hasLocked && (
            <p className="mt-3 text-xs text-zinc-500">
              Locked fields can't be changed here. Fix them in the source file.
            </p>
          )}
        </div>
      )}

      {/* Correction log */}
      {mode !== "empty" && (
        <div className="mt-8">
          <h3 className="text-base font-semibold text-white">
            Correction log{" "}
            <span className="ml-1 text-sm font-normal text-zinc-400">
              ({corrections.length})
            </span>
          </h3>
          {corrections.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">
              No corrections yet. Edit a cell or standardize values and each
              change is recorded here.
            </p>
          ) : (
            <ul className="mt-3 max-h-72 divide-y divide-zinc-800 overflow-y-auto rounded-xl border border-zinc-800">
              {corrections.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="text-white">
                      Row {c.row}, {c.fieldLabel}
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          c.method === "standardized"
                            ? "bg-orange-500/20 text-orange-300"
                            : "bg-zinc-700/60 text-zinc-300"
                        }`}
                      >
                        {c.method === "standardized"
                          ? "Standardized"
                          : "Edited"}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      <span className="line-through">
                        {c.from || "(empty)"}
                      </span>
                      <span className="mx-2 text-zinc-600">to</span>
                      <span className="text-orange-300">
                        {c.to || "(empty)"}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => undo(c)}
                    className="shrink-0 rounded-md px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                  >
                    Undo
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Save */}
      {mode !== "empty" && (
        <div className="mt-auto pt-8">
          <div className="border-t border-zinc-800 pt-5">
            <div className="max-w-xl">
              <label
                htmlFor="correction-reason"
                className="text-sm font-medium text-white"
              >
                Reason for these corrections
              </label>
              <input
                id="correction-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="For example: vendor sent dates in the wrong format"
                className={`${inputClass} mt-1.5 border-zinc-700`}
              />
            </div>

            {status === "error" && saveError && (
              <p className="mt-3 text-sm text-red-400" role="alert">
                {saveError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={discardAll}
                disabled={corrections.length === 0 || status === "saving"}
                className={btnSecondary}
              >
                Discard all changes
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!canSave}
                className={btnPrimary}
              >
                {status === "saving"
                  ? "Saving…"
                  : status === "saved"
                    ? "Saved"
                    : `Save ${plural(corrections.length, "correction", "corrections")}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
