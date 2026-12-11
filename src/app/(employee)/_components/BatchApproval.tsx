"use client";

import { useEffect, useRef, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type BatchStatus =
  | "draft"
  | "submitted"
  | "returned"
  | "approved"
  | "rejected";

export type CorrectionNote = {
  id: string;
  text: string;
  row?: number;
  field?: string;
};

export type WorkflowEvent = {
  id: string;
  type: "submitted" | "resubmitted" | "returned" | "approved" | "rejected";
  actor: string;
  /** ISO date-time */
  at: string;
  note?: string;
  corrections?: CorrectionNote[];
};

export type BatchCheck = {
  id: string;
  label: string;
  passed: boolean;
  /** A failed blocking check stops submission and approval */
  blocking?: boolean;
  detail?: string;
};

export type ApprovalBatch = {
  id: string;
  name: string;
  dataSource?: string;
  ownerId: string;
  ownerName: string;
  status: BatchStatus;
  rows: number;
  passedRows: number;
  rejectedRows: number;
  correctionsMade?: number;
  /** Note the employee left for the reviewer */
  submitterNote?: string;
  checks?: BatchCheck[];
  /** Open correction notes from the latest return */
  corrections?: CorrectionNote[];
  history?: WorkflowEvent[];
};

export type ApprovalUser = {
  id: string;
  name: string;
  /** Only "admin" can approve, reject or return batches. Anything else is treated as "employee". */
  role?: "employee" | "admin";
};

export type ApprovalPermissions = {
  /** Can submit their own batches */
  submit?: boolean;
};

export type SubmitPayload = {
  batchId: string;
  note: string;
  resubmission: boolean;
  /** Ids of the correction notes the employee says they fixed */
  addressedNoteIds: string[];
};

export type DecisionPayload = {
  batchId: string;
  decision: "approve" | "reject" | "return";
  comment: string;
  /** Only for "return" */
  corrections?: CorrectionNote[];
};

type Props = {
  batch?: ApprovalBatch;
  currentUser?: ApprovalUser;
  permissions?: ApprovalPermissions;
  onSubmitBatch?: (payload: SubmitPayload) => Promise<void>;
  onDecide?: (payload: DecisionPayload) => Promise<void>;
};

/* ---------------------------- Helpers ---------------------------- */

const NO_PERMISSIONS: ApprovalPermissions = {};
const NO_CHECKS: BatchCheck[] = [];
const NO_NOTES: CorrectionNote[] = [];
const NO_HISTORY: WorkflowEvent[] = [];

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
function fmtDate(iso: string, local: boolean) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = local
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
        h: 0,
        mi: 0,
      };
  const date = `${p.d} ${MONTHS[p.mo]} ${p.y}`;
  return local ? `${date}, ${pad(p.h)}:${pad(p.mi)}` : date;
}

const EVENT_LABEL: Record<WorkflowEvent["type"], string> = {
  submitted: "Submitted for review",
  resubmitted: "Resubmitted after corrections",
  returned: "Returned with correction notes",
  approved: "Approved",
  rejected: "Rejected",
};

const EVENT_DOT: Record<WorkflowEvent["type"], string> = {
  submitted: "bg-zinc-500",
  resubmitted: "bg-zinc-500",
  returned: "bg-yellow-400",
  approved: "bg-orange-500",
  rejected: "bg-red-500",
};

const STATUS_BADGE: Record<BatchStatus, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-zinc-700/60 text-zinc-200" },
  submitted: {
    label: "Waiting for review",
    cls: "bg-yellow-400/15 text-yellow-200",
  },
  returned: { label: "Returned", cls: "bg-yellow-400/15 text-yellow-200" },
  approved: { label: "Approved", cls: "bg-orange-500/20 text-orange-300" },
  rejected: { label: "Rejected", cls: "bg-red-500/15 text-red-300" },
};

const fieldClass =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400";
const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";

type DraftNote = { id: string; text: string; row: string; field: string };
type Decision = "approve" | "reject" | "return";

/* --------------------------- Component --------------------------- */

export default function BatchApproval({
  batch,
  currentUser,
  permissions = NO_PERMISSIONS,
  onSubmitBatch,
  onDecide,
}: Props) {
  const counter = useRef(0);

  // Starts from the props. Give the component a new `key` to load a different batch.
  const [status, setStatus] = useState<BatchStatus>(batch?.status ?? "draft");
  const [history, setHistory] = useState<WorkflowEvent[]>(
    batch?.history ?? NO_HISTORY,
  );
  const [openNotes, setOpenNotes] = useState<CorrectionNote[]>(
    batch?.corrections ?? NO_NOTES,
  );

  const [note, setNote] = useState("");
  const [addressed, setAddressed] = useState<Record<string, boolean>>({});

  const [decision, setDecision] = useState<Decision | null>(null);
  const [comment, setComment] = useState("");
  const [drafts, setDrafts] = useState<DraftNote[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [local, setLocal] = useState(false);
  useEffect(() => setLocal(true), []);

  /* --------------------------- Permissions --------------------------- */

  const isOwner = !!batch && !!currentUser && batch.ownerId === currentUser.id;
  const canSubmit =
    isOwner &&
    !!permissions.submit &&
    (status === "draft" || status === "returned");
  // Only admins decide on batches, and nobody decides on their own batch
  const isAdmin = currentUser?.role === "admin";
  const canReview = isAdmin && !isOwner && status === "submitted";
  const selfReviewBlocked = isAdmin && isOwner && status === "submitted";

  const checks = batch?.checks ?? NO_CHECKS;
  const blockingFailed = checks.filter((c) => !c.passed && c.blocking);
  const softFailed = checks.filter((c) => !c.passed && !c.blocking);

  const allAddressed =
    openNotes.length > 0 && openNotes.every((n) => addressed[n.id]);

  /* ------------------------------ Actions ------------------------------ */

  function addEvent(
    type: WorkflowEvent["type"],
    text: string,
    corrections?: CorrectionNote[],
  ) {
    setHistory((h) => [
      ...h,
      {
        id: `local-${++counter.current}`,
        type,
        actor: currentUser?.name ?? "You",
        at: new Date().toISOString(),
        note: text || undefined,
        corrections,
      },
    ]);
  }

  async function submitBatch() {
    if (!batch || !canSubmit || busy) return;
    if (status === "draft" && blockingFailed.length > 0) return;
    if (status === "returned" && !allAddressed) return;
    setBusy(true);
    setError(null);
    const resubmission = status === "returned";
    try {
      await onSubmitBatch?.({
        batchId: batch.id,
        note: note.trim(),
        resubmission,
        addressedNoteIds: openNotes
          .filter((n) => addressed[n.id])
          .map((n) => n.id),
      });
      addEvent(resubmission ? "resubmitted" : "submitted", note.trim());
      setStatus("submitted");
      setOpenNotes([]);
      setNote("");
      setAddressed({});
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The batch could not be submitted. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const cleanedDrafts = (): CorrectionNote[] =>
    drafts
      .filter((d) => d.text.trim())
      .map((d) => ({
        id: `note-${++counter.current}`,
        text: d.text.trim(),
        ...(d.row && { row: Number(d.row) }),
        ...(d.field.trim() && { field: d.field.trim() }),
      }));

  const draftError = (d: DraftNote): string | null => {
    if (!d.text.trim() && (d.row || d.field.trim()))
      return "Describe what needs fixing.";
    if (d.row && !/^[1-9]\d*$/.test(d.row))
      return "Row must be a whole number above 0.";
    return null;
  };

  const decisionProblem: string | null = !decision
    ? "Choose a decision."
    : decision === "reject" && !comment.trim()
      ? "Give a reason for rejecting."
      : decision === "return" && cleanedDrafts().length === 0
        ? "Add at least one correction note."
        : decision === "return" && drafts.some((d) => draftError(d))
          ? "Fix the highlighted notes."
          : decision === "approve" && blockingFailed.length > 0
            ? "Blocking checks failed. Return or reject this batch instead."
            : null;

  async function decide() {
    setAttempted(true);
    if (!batch || !canReview || busy || decisionProblem || !decision) return;
    setBusy(true);
    setError(null);
    const corrections = decision === "return" ? cleanedDrafts() : undefined;
    try {
      await onDecide?.({
        batchId: batch.id,
        decision,
        comment: comment.trim(),
        corrections,
      });
      if (decision === "approve") {
        addEvent("approved", comment.trim());
        setStatus("approved");
      } else if (decision === "reject") {
        addEvent("rejected", comment.trim());
        setStatus("rejected");
      } else {
        addEvent("returned", comment.trim(), corrections);
        setOpenNotes(corrections ?? []);
        setStatus("returned");
      }
      setDecision(null);
      setComment("");
      setDrafts([]);
      setAttempted(false);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Your decision could not be saved. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const newDraft = (): DraftNote => ({
    id: `draft-${++counter.current}`,
    text: "",
    row: "",
    field: "",
  });
  const updateDraft = (id: string, patch: Partial<DraftNote>) =>
    setDrafts((d) => d.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  function chooseDecision(d: Decision) {
    setDecision(d);
    setAttempted(false);
    if (d === "return" && drafts.length === 0) setDrafts([newDraft()]);
  }

  /* ----------------------------- Derived UI ----------------------------- */

  const lastEvent = (type: WorkflowEvent["type"]) =>
    [...history].reverse().find((e) => e.type === type);

  const banner: { headline: string; sub: string; tone: string } = (() => {
    const orange = "border-orange-500/50 bg-orange-500/10 text-orange-300";
    const yellow = "border-yellow-400/50 bg-yellow-400/10 text-yellow-200";
    const red = "border-red-500/50 bg-red-500/10 text-red-300";
    const grey = "border-zinc-700 bg-zinc-900 text-zinc-300";

    if (!batch)
      return {
        headline: "No batch to show",
        sub: "A batch will appear here once it's created.",
        tone: grey,
      };

    if (status === "approved") {
      const e = lastEvent("approved");
      return {
        headline: "Batch approved",
        sub: e
          ? `Approved by ${e.actor} on ${fmtDate(e.at, local)}.`
          : "This batch is approved.",
        tone: orange,
      };
    }
    if (status === "rejected") {
      const e = lastEvent("rejected");
      return {
        headline: "Batch rejected",
        sub: e?.note ? `Reason: ${e.note}` : "This batch was rejected.",
        tone: red,
      };
    }
    if (status === "returned")
      return isOwner
        ? {
            headline: `Returned with ${plural(openNotes.length, "correction", "corrections")} to fix`,
            sub: "Address each note, then resubmit.",
            tone: yellow,
          }
        : {
            headline: "Returned for corrections",
            sub: `${batch.ownerName} needs to fix ${plural(openNotes.length, "note", "notes")} and resubmit.`,
            tone: grey,
          };
    if (status === "submitted") {
      if (canReview)
        return {
          headline: "Waiting for your decision",
          sub: "Approve it, reject it, or return it with correction notes.",
          tone: yellow,
        };
      if (selfReviewBlocked)
        return {
          headline: "You can't review your own batch",
          sub: "Another admin has to make the decision.",
          tone: yellow,
        };
      if (isOwner)
        return {
          headline: "Submitted for admin review",
          sub: "An admin will decide. You'll see the decision here, and the batch can't be edited until then.",
          tone: orange,
        };
      return {
        headline: "Waiting for an admin to review",
        sub: `${batch.ownerName} submitted this batch. Only admins can approve, reject or return it.`,
        tone: grey,
      };
    }
    // draft
    if (canSubmit)
      return blockingFailed.length > 0
        ? {
            headline: `Fix ${plural(blockingFailed.length, "blocking issue", "blocking issues")} before submitting`,
            sub: "Submitting is turned off until these checks pass.",
            tone: red,
          }
        : {
            headline: "Ready to submit",
            sub:
              softFailed.length > 0
                ? `${plural(softFailed.length, "warning", "warnings")} to look at, but none stop you submitting.`
                : "All checks passed.",
            tone: orange,
          };
    return {
      headline: "Draft, not submitted yet",
      sub: isOwner
        ? "You don't have permission to submit batches."
        : `${batch.ownerName} hasn't submitted this batch.`,
      tone: grey,
    };
  })();

  const passRate =
    batch && batch.rows > 0
      ? Math.round((batch.passedRows / batch.rows) * 100)
      : null;

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Batch approval"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      {batch && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-white">{batch.name}</h2>
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[status].cls}`}
              >
                {STATUS_BADGE[status].label}
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-400">
              {batch.dataSource ? `${batch.dataSource}, ` : ""}
              {isOwner ? "your batch" : `submitted by ${batch.ownerName}`}
            </p>
          </div>
        </div>
      )}

      <div
        className={`rounded-xl border px-5 py-4 ${banner.tone}`}
        role="status"
      >
        <p className="text-lg font-semibold sm:text-xl">{banner.headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{banner.sub}</p>
      </div>

      {error && (
        <p className="mt-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      {batch && (
        <div className="mt-6 grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* Main column */}
          <div className="min-w-0 space-y-8">
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                {
                  label: "Rows in batch",
                  value: fmtNum(batch.rows),
                  cls: "text-white",
                },
                {
                  label: "Passed validation",
                  value: passRate === null ? "-" : `${passRate}%`,
                  cls: "text-orange-400",
                },
                {
                  label: "Rejected rows",
                  value: fmtNum(batch.rejectedRows),
                  cls:
                    batch.rejectedRows > 0 ? "text-yellow-300" : "text-white",
                },
                {
                  label: "Corrections made",
                  value: fmtNum(batch.correctionsMade ?? 0),
                  cls: "text-white",
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-4"
                >
                  <dt className="text-sm text-zinc-400">{s.label}</dt>
                  <dd
                    className={`mt-2 text-3xl font-semibold tabular-nums ${s.cls}`}
                  >
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>

            {checks.length > 0 && (
              <div>
                <h3 className="text-base font-semibold text-white">
                  Automated checks
                </h3>
                <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-zinc-800">
                  {checks.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-start justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm text-white">{c.label}</p>
                        {c.detail && (
                          <p className="mt-0.5 text-xs text-zinc-500">
                            {c.detail}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {!c.passed && c.blocking && (
                          <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] font-medium text-red-300">
                            Blocking
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${c.passed ? "bg-orange-500/20 text-orange-300" : c.blocking ? "bg-red-500/15 text-red-300" : "bg-yellow-400/15 text-yellow-200"}`}
                        >
                          {c.passed ? "Passed" : "Failed"}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {batch.submitterNote && status !== "draft" && (
              <div>
                <h3 className="text-base font-semibold text-white">
                  Note from {isOwner ? "you" : batch.ownerName}
                </h3>
                <p className="mt-2 whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-300">
                  {batch.submitterNote}
                </p>
              </div>
            )}

            {/* Correction notes from the reviewer */}
            {status === "returned" && openNotes.length > 0 && (
              <div>
                <h3 className="text-base font-semibold text-white">
                  Correction notes{" "}
                  <span className="ml-1 text-sm font-normal text-zinc-400">
                    ({openNotes.length})
                  </span>
                </h3>
                <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-yellow-400/40">
                  {openNotes.map((n) => (
                    <li key={n.id} className="px-4 py-3">
                      {canSubmit ? (
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={!!addressed[n.id]}
                            onChange={(e) =>
                              setAddressed((a) => ({
                                ...a,
                                [n.id]: e.target.checked,
                              }))
                            }
                            className="mt-1 h-4 w-4 shrink-0 accent-orange-500"
                          />
                          <NoteBody n={n} />
                        </label>
                      ) : (
                        <NoteBody n={n} />
                      )}
                    </li>
                  ))}
                </ul>
                {canSubmit && (
                  <p className="mt-2 text-xs text-zinc-500">
                    {Object.values(addressed).filter(Boolean).length} of{" "}
                    {openNotes.length} marked as fixed. Tick every note to
                    resubmit.
                  </p>
                )}
              </div>
            )}

            {/* Employee: submit or resubmit */}
            {canSubmit && (
              <div>
                <h3 className="text-base font-semibold text-white">
                  {status === "returned"
                    ? "Resubmit for review"
                    : "Submit for review"}
                </h3>
                <label
                  htmlFor="submit-note"
                  className="mt-3 block text-sm text-zinc-300"
                >
                  Note to the reviewer (optional)
                </label>
                <textarea
                  id="submit-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    status === "returned"
                      ? "Say what you changed"
                      : "Anything the reviewer should know"
                  }
                  className={`${fieldClass} mt-1.5`}
                />
                <div className="mt-3 flex items-center justify-end gap-3">
                  {status === "draft" && blockingFailed.length > 0 && (
                    <span className="text-xs text-red-300">
                      Fix the blocking checks first.
                    </span>
                  )}
                  {status === "returned" && !allAddressed && (
                    <span className="text-xs text-zinc-500">
                      Tick every correction note first.
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={submitBatch}
                    disabled={
                      busy ||
                      (status === "draft" && blockingFailed.length > 0) ||
                      (status === "returned" && !allAddressed)
                    }
                    className={btnPrimary}
                  >
                    {busy
                      ? "Submitting…"
                      : status === "returned"
                        ? "Resubmit for review"
                        : "Submit for review"}
                  </button>
                </div>
              </div>
            )}

            {/* Reviewer: decide */}
            {canReview && (
              <div>
                <h3 className="text-base font-semibold text-white">
                  Your decision
                </h3>
                <div
                  role="radiogroup"
                  aria-label="Decision"
                  className="mt-3 grid gap-3 sm:grid-cols-3"
                >
                  {(
                    [
                      {
                        id: "approve",
                        title: "Approve",
                        hint: "The batch can go ahead",
                        block:
                          blockingFailed.length > 0
                            ? "Blocking checks failed."
                            : null,
                      },
                      {
                        id: "return",
                        title: "Return with notes",
                        hint: "Send it back to be fixed",
                        block: null,
                      },
                      {
                        id: "reject",
                        title: "Reject",
                        hint: "This batch can't be used",
                        block: null,
                      },
                    ] as {
                      id: Decision;
                      title: string;
                      hint: string;
                      block: string | null;
                    }[]
                  ).map((o) => {
                    const on = decision === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={!!o.block}
                        onClick={() => chooseDecision(o.id)}
                        className={`rounded-xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed ${
                          o.block
                            ? "border-zinc-800 opacity-60"
                            : on
                              ? "border-orange-500 bg-orange-500/10"
                              : "border-zinc-800 hover:border-orange-500/50"
                        }`}
                      >
                        <span className="block text-sm font-semibold text-white">
                          {o.title}
                        </span>
                        <span
                          className={`mt-1 block text-xs ${o.block ? "text-red-300" : "text-zinc-400"}`}
                        >
                          {o.block ?? o.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {decision === "return" && (
                  <div className="mt-4">
                    <p className="text-sm font-medium text-white">
                      Correction notes
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Be specific. The employee has to tick off each note before
                      resubmitting.
                    </p>
                    <ul className="mt-3 space-y-3">
                      {drafts.map((d, idx) => {
                        const err = attempted ? draftError(d) : null;
                        return (
                          <li
                            key={d.id}
                            className={`rounded-xl border bg-zinc-950 p-3 ${err ? "border-red-500/60" : "border-zinc-800"}`}
                          >
                            <div className="flex items-start gap-3">
                              <input
                                aria-label={`Correction note ${idx + 1}`}
                                value={d.text}
                                onChange={(e) =>
                                  updateDraft(d.id, { text: e.target.value })
                                }
                                placeholder="What needs to be fixed?"
                                className={fieldClass}
                              />
                              <button
                                type="button"
                                aria-label={`Remove correction note ${idx + 1}`}
                                onClick={() =>
                                  setDrafts((x) =>
                                    x.filter((y) => y.id !== d.id),
                                  )
                                }
                                className="shrink-0 rounded-md px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                              >
                                Remove
                              </button>
                            </div>
                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                              <input
                                aria-label={`Row for note ${idx + 1} (optional)`}
                                inputMode="numeric"
                                value={d.row}
                                onChange={(e) =>
                                  updateDraft(d.id, {
                                    row: e.target.value.trim(),
                                  })
                                }
                                placeholder="Row (optional)"
                                className={fieldClass}
                              />
                              <input
                                aria-label={`Field for note ${idx + 1} (optional)`}
                                value={d.field}
                                onChange={(e) =>
                                  updateDraft(d.id, { field: e.target.value })
                                }
                                placeholder="Field (optional)"
                                className={fieldClass}
                              />
                            </div>
                            {err && (
                              <p className="mt-1.5 text-xs text-red-400">
                                {err}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    <button
                      type="button"
                      onClick={() => setDrafts((d) => [...d, newDraft()])}
                      className={`${btnSecondary} mt-3`}
                    >
                      Add correction note
                    </button>
                  </div>
                )}

                {decision && (
                  <div className="mt-4">
                    <label
                      htmlFor="decision-comment"
                      className="text-sm font-medium text-white"
                    >
                      {decision === "reject"
                        ? "Reason for rejecting"
                        : "Comment (optional)"}
                    </label>
                    <textarea
                      id="decision-comment"
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      aria-required={decision === "reject"}
                      className={`${fieldClass} mt-1.5 ${attempted && decision === "reject" && !comment.trim() ? "border-red-500/70" : ""}`}
                    />
                  </div>
                )}

                {attempted && decisionProblem && (
                  <p className="mt-3 text-sm text-red-400" role="alert">
                    {decisionProblem}
                  </p>
                )}

                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={decide}
                    disabled={busy || !decision}
                    className={btnPrimary}
                  >
                    {busy
                      ? "Saving…"
                      : decision === "approve"
                        ? "Approve batch"
                        : decision === "reject"
                          ? "Reject batch"
                          : decision === "return"
                            ? "Return to employee"
                            : "Choose a decision"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* History */}
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-white">History</h3>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">
                Nothing has happened to this batch yet.
              </p>
            ) : (
              <ol className="mt-4 space-y-5 border-l border-zinc-800 pl-5">
                {[...history]
                  .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
                  .map((e) => (
                    <li key={e.id} className="relative">
                      <span
                        className={`absolute -left-[1.62rem] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-black ${EVENT_DOT[e.type]}`}
                        aria-hidden="true"
                      />
                      <p className="text-sm font-medium text-white">
                        {EVENT_LABEL[e.type]}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {e.actor}, {fmtDate(e.at, local)}
                      </p>
                      {e.note && (
                        <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-400">
                          {e.note}
                        </p>
                      )}
                      {(e.corrections?.length ?? 0) > 0 && (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-zinc-400">
                          {e.corrections!.map((c) => (
                            <li key={c.id}>
                              {c.row ? `Row ${c.row}` : ""}
                              {c.row && c.field ? ", " : ""}
                              {c.field ?? ""}
                              {c.row || c.field ? ": " : ""}
                              {c.text}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** One correction note's text, with its row and field when given */
function NoteBody({ n }: { n: CorrectionNote }) {
  return (
    <span className="min-w-0 text-sm text-zinc-200">
      {(n.row || n.field) && (
        <span className="mr-2 rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-300">
          {n.row ? `Row ${n.row}` : ""}
          {n.row && n.field ? ", " : ""}
          {n.field ?? ""}
        </span>
      )}
      {n.text}
    </span>
  );
}
