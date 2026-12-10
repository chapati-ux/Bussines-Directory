"use client";

import { useRef, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type TargetOption = { id: string; title: string };

export type BlockerSeverity = "slowing" | "blocked";

export type WorkSubmissionPayload = {
  completed: { text: string; targetId?: string; quantity?: number }[];
  pending: { text: string; targetId?: string; expectedBy?: string }[];
  blockers: {
    text: string;
    severity: BlockerSeverity;
    helpFrom?: string;
    targetId?: string;
  }[];
  notes: string;
  submittedBy?: string;
};

type Props = {
  /** Assigned targets the person can link their items to. The link field is hidden when empty. */
  targets?: TargetOption[];
  submittedBy?: string;
  /** Who blockers are flagged to, used in the banner text */
  notifyOnBlockers?: string;
  onSubmit?: (payload: WorkSubmissionPayload) => Promise<void>;
};

type ItemKind = "completed" | "pending" | "blockers";

type Item = {
  id: string;
  text: string;
  targetId: string;
  quantity: string;
  expectedBy: string;
  severity: BlockerSeverity;
  helpFrom: string;
};

/* ---------------------------- Helpers ---------------------------- */

const NO_TARGETS: TargetOption[] = [];

const SECTIONS: {
  key: ItemKind;
  title: string;
  hint: string;
  add: string;
  placeholder: string;
}[] = [
  {
    key: "completed",
    title: "Completed work",
    hint: "What you finished since your last update.",
    add: "Add completed item",
    placeholder: "For example: Imported 180 invoice rows for batch #204",
  },
  {
    key: "pending",
    title: "Pending items",
    hint: "What is still open and when you expect to finish it.",
    add: "Add pending item",
    placeholder: "For example: Fix 12 rows with missing GST numbers",
  },
  {
    key: "blockers",
    title: "Blockers",
    hint: "Anything stopping or slowing your work. These are flagged for follow-up.",
    add: "Add blocker",
    placeholder: "For example: Vendor hasn't sent the corrected file",
  },
];

const isBlank = (i: Item) =>
  !i.text.trim() &&
  !i.targetId &&
  !i.quantity &&
  !i.expectedBy &&
  !i.helpFrom.trim();

function itemError(kind: ItemKind, i: Item): string | null {
  if (isBlank(i)) return null; // empty rows are ignored on submit
  if (!i.text.trim()) return "Describe this item.";
  if (kind === "completed" && i.quantity && !/^[1-9]\d*$/.test(i.quantity))
    return "Enter a whole number above 0.";
  return null;
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const fieldClass =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 [color-scheme:dark]";
const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";

/* --------------------------- Component --------------------------- */

export default function WorkSubmission({
  targets = NO_TARGETS,
  submittedBy,
  notifyOnBlockers = "your reviewer",
  onSubmit,
}: Props) {
  const counter = useRef(0);
  const newItem = (): Item => ({
    id: `item-${++counter.current}`,
    text: "",
    targetId: "",
    quantity: "",
    expectedBy: "",
    severity: "slowing",
    helpFrom: "",
  });

  const [lists, setLists] = useState<Record<ItemKind, Item[]>>({
    completed: [],
    pending: [],
    blockers: [],
  });
  const [notes, setNotes] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState({ completed: 0, pending: 0, blockers: 0 });

  /* ----------------------------- Actions ----------------------------- */

  const addItem = (k: ItemKind) =>
    setLists((l) => ({ ...l, [k]: [...l[k], newItem()] }));
  const removeItem = (k: ItemKind, id: string) =>
    setLists((l) => ({ ...l, [k]: l[k].filter((i) => i.id !== id) }));
  const updateItem = (k: ItemKind, id: string, patch: Partial<Item>) =>
    setLists((l) => ({
      ...l,
      [k]: l[k].map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));

  async function submit() {
    setAttempted(true);
    if (errorCount > 0 || totalEntered === 0) return;

    const keep = (k: ItemKind) => lists[k].filter((i) => !isBlank(i));
    const payload: WorkSubmissionPayload = {
      completed: keep("completed").map((i) => ({
        text: i.text.trim(),
        ...(i.targetId && { targetId: i.targetId }),
        ...(i.quantity && { quantity: Number(i.quantity) }),
      })),
      pending: keep("pending").map((i) => ({
        text: i.text.trim(),
        ...(i.targetId && { targetId: i.targetId }),
        ...(i.expectedBy && { expectedBy: i.expectedBy }),
      })),
      blockers: keep("blockers").map((i) => ({
        text: i.text.trim(),
        severity: i.severity,
        ...(i.helpFrom.trim() && { helpFrom: i.helpFrom.trim() }),
        ...(i.targetId && { targetId: i.targetId }),
      })),
      notes: notes.trim(),
      submittedBy,
    };

    setStatus("submitting");
    setSubmitError(null);
    try {
      await onSubmit?.(payload);
      setSent({
        completed: payload.completed.length,
        pending: payload.pending.length,
        blockers: payload.blockers.length,
      });
      setStatus("success");
    } catch (e) {
      setSubmitError(
        e instanceof Error
          ? e.message
          : "Your update could not be submitted. Try again.",
      );
      setStatus("error");
    }
  }

  function reset() {
    setLists({ completed: [], pending: [], blockers: [] });
    setNotes("");
    setAttempted(false);
    setStatus("idle");
    setSubmitError(null);
  }

  /* ----------------------------- Derived ----------------------------- */

  const filled = (k: ItemKind) => lists[k].filter((i) => !isBlank(i));
  const counts = {
    completed: filled("completed").length,
    pending: filled("pending").length,
    blockers: filled("blockers").length,
  };
  const hasNotes = notes.trim().length > 0;
  const totalEntered =
    counts.completed + counts.pending + counts.blockers + (hasNotes ? 1 : 0);
  const errorCount = (
    ["completed", "pending", "blockers"] as ItemKind[]
  ).reduce((a, k) => a + lists[k].filter((i) => itemError(k, i)).length, 0);
  const blockedCount = filled("blockers").filter(
    (i) => i.severity === "blocked",
  ).length;

  // ---- Derive the "mode" of the UI from the data ----
  const mode:
    | "success"
    | "empty"
    | "errors"
    | "blocked"
    | "blockers"
    | "ready" =
    status === "success"
      ? "success"
      : totalEntered === 0
        ? "empty"
        : attempted && errorCount > 0
          ? "errors"
          : blockedCount > 0
            ? "blocked"
            : counts.blockers > 0
              ? "blockers"
              : "ready";

  const headline = {
    success: "Update submitted",
    empty: "Nothing to submit yet",
    errors: `Fix ${plural(errorCount, "problem", "problems")} before submitting`,
    blocked: `You're blocked on ${plural(blockedCount, "item", "items")}`,
    blockers: `${plural(counts.blockers, "blocker", "blockers")} will be flagged`,
    ready: "Ready to submit",
  }[mode];

  const subline = {
    success: "Thank you. Your reviewer can see this update now.",
    empty: "Add completed work, pending items, blockers or a note.",
    errors: "The items marked in red need a description or a valid number.",
    blocked: `This update will be flagged to ${notifyOnBlockers} as needing help.`,
    blockers: `${notifyOnBlockers[0].toUpperCase()}${notifyOnBlockers.slice(1)} will see these when you submit.`,
    ready: "Check your items, then submit.",
  }[mode];

  const tone = {
    success: "border-orange-500/50 bg-orange-500/10 text-orange-300",
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    errors: "border-red-500/50 bg-red-500/10 text-red-300",
    blocked: "border-red-500/50 bg-red-500/10 text-red-300",
    blockers: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    ready: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  const targetSelect = (k: ItemKind, i: Item) =>
    targets.length > 0 && (
      <div>
        <label htmlFor={`${i.id}-target`} className="text-xs text-zinc-400">
          Related target (optional)
        </label>
        <select
          id={`${i.id}-target`}
          value={i.targetId}
          onChange={(e) => updateItem(k, i.id, { targetId: e.target.value })}
          className={`${fieldClass} mt-1`}
        >
          <option value="">Not linked to a target</option>
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </div>
    );

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Submit work update"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      <div
        className={`rounded-xl border px-5 py-4 ${tone}`}
        role={mode === "errors" || mode === "blocked" ? "alert" : "status"}
      >
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{subline}</p>
      </div>

      {/* Success */}
      {status === "success" && (
        <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-6">
          <p className="text-sm text-zinc-300">
            Sent: {plural(sent.completed, "completed item", "completed items")},{" "}
            {plural(sent.pending, "pending item", "pending items")}
            {sent.blockers > 0
              ? `, ${plural(sent.blockers, "blocker", "blockers")}`
              : ""}
            .
          </p>
          <button
            type="button"
            onClick={reset}
            className={`${btnPrimary} mt-4`}
          >
            Start a new update
          </button>
        </div>
      )}

      {status !== "success" && (
        <>
          <dl className="mt-6 grid grid-cols-3 gap-4">
            {[
              {
                label: "Completed",
                value: counts.completed,
                cls: "text-orange-400",
              },
              { label: "Pending", value: counts.pending, cls: "text-white" },
              {
                label: "Blockers",
                value: counts.blockers,
                cls: counts.blockers > 0 ? "text-yellow-300" : "text-white",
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

          <div className="mt-8 space-y-8">
            {SECTIONS.map((s) => (
              <fieldset key={s.key} className="min-w-0">
                <legend className="text-base font-semibold text-white">
                  {s.title}
                </legend>
                <p className="mt-1 text-sm text-zinc-400">{s.hint}</p>

                <ul className="mt-3 space-y-3">
                  {lists[s.key].map((i, idx) => {
                    const err = attempted ? itemError(s.key, i) : null;
                    return (
                      <li
                        key={i.id}
                        className={`rounded-xl border bg-zinc-950 p-4 ${err ? "border-red-500/60" : s.key === "blockers" && i.severity === "blocked" ? "border-red-500/40" : "border-zinc-800"}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <input
                              aria-label={`${s.title} item ${idx + 1}`}
                              aria-invalid={!!err}
                              value={i.text}
                              onChange={(e) =>
                                updateItem(s.key, i.id, {
                                  text: e.target.value,
                                })
                              }
                              placeholder={s.placeholder}
                              className={fieldClass}
                            />
                            {err && (
                              <p className="mt-1 text-xs text-red-400">{err}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(s.key, i.id)}
                            className="shrink-0 rounded-md px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                            aria-label={`Remove ${s.title.toLowerCase()} item ${idx + 1}`}
                          >
                            Remove
                          </button>
                        </div>

                        <div className="mt-3 grid gap-3 sm:grid-cols-3">
                          {s.key === "completed" && (
                            <>
                              {targetSelect(s.key, i)}
                              <div>
                                <label
                                  htmlFor={`${i.id}-qty`}
                                  className="text-xs text-zinc-400"
                                >
                                  How many (optional)
                                </label>
                                <input
                                  id={`${i.id}-qty`}
                                  inputMode="numeric"
                                  value={i.quantity}
                                  onChange={(e) =>
                                    updateItem(s.key, i.id, {
                                      quantity: e.target.value.trim(),
                                    })
                                  }
                                  placeholder="e.g. 180"
                                  className={`${fieldClass} mt-1`}
                                />
                              </div>
                            </>
                          )}
                          {s.key === "pending" && (
                            <>
                              {targetSelect(s.key, i)}
                              <div>
                                <label
                                  htmlFor={`${i.id}-by`}
                                  className="text-xs text-zinc-400"
                                >
                                  Expected by (optional)
                                </label>
                                <input
                                  id={`${i.id}-by`}
                                  type="date"
                                  value={i.expectedBy}
                                  onChange={(e) =>
                                    updateItem(s.key, i.id, {
                                      expectedBy: e.target.value,
                                    })
                                  }
                                  className={`${fieldClass} mt-1`}
                                />
                              </div>
                            </>
                          )}
                          {s.key === "blockers" && (
                            <>
                              <div>
                                <label
                                  htmlFor={`${i.id}-sev`}
                                  className="text-xs text-zinc-400"
                                >
                                  How serious is it?
                                </label>
                                <select
                                  id={`${i.id}-sev`}
                                  value={i.severity}
                                  onChange={(e) =>
                                    updateItem(s.key, i.id, {
                                      severity: e.target
                                        .value as BlockerSeverity,
                                    })
                                  }
                                  className={`${fieldClass} mt-1`}
                                >
                                  <option value="slowing">
                                    Slowing me down
                                  </option>
                                  <option value="blocked">Fully blocked</option>
                                </select>
                              </div>
                              <div>
                                <label
                                  htmlFor={`${i.id}-help`}
                                  className="text-xs text-zinc-400"
                                >
                                  Who can unblock it? (optional)
                                </label>
                                <input
                                  id={`${i.id}-help`}
                                  value={i.helpFrom}
                                  onChange={(e) =>
                                    updateItem(s.key, i.id, {
                                      helpFrom: e.target.value,
                                    })
                                  }
                                  placeholder="Name or team"
                                  className={`${fieldClass} mt-1`}
                                />
                              </div>
                              {targetSelect(s.key, i)}
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <button
                  type="button"
                  onClick={() => addItem(s.key)}
                  className={`${btnSecondary} mt-3`}
                >
                  {s.add}
                </button>
              </fieldset>
            ))}

            <div>
              <label
                htmlFor="work-notes"
                className="text-base font-semibold text-white"
              >
                Notes
              </label>
              <p className="mt-1 text-sm text-zinc-400">
                Anything your reviewer should know that doesn't fit above.
              </p>
              <textarea
                id="work-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={`${fieldClass} mt-3`}
              />
            </div>
          </div>

          {/* Submit */}
          <div className="mt-auto pt-8">
            <div className="border-t border-zinc-800 pt-5">
              {status === "error" && submitError && (
                <p className="mb-3 text-sm text-red-400" role="alert">
                  {submitError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={reset}
                  disabled={
                    totalEntered === 0 &&
                    lists.completed.length +
                      lists.pending.length +
                      lists.blockers.length ===
                      0
                  }
                  className={btnSecondary}
                >
                  Clear everything
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={totalEntered === 0 || status === "submitting"}
                  className={btnPrimary}
                >
                  {status === "submitting" ? "Submitting…" : "Submit update"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
