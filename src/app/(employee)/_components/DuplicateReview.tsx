"use client";

import { useMemo, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type MatchDecision = "merge" | "keep_separate" | "escalate";

export type MatchField = { key: string; label: string };

export type DuplicateRecord = {
  id: string;
  /** Short name shown above the record, e.g. "Existing employee" */
  label?: string;
  /** Where it came from, e.g. "Imported row 14" */
  source?: string;
  values: Record<string, string>;
};

export type DecisionInfo = {
  type: MatchDecision;
  by?: string;
  /** ISO date string */
  at?: string;
  note?: string;
};

export type DuplicateMatch = {
  id: string;
  /** 0 to 100 */
  score: number;
  /** Why these records were matched, e.g. "Same email" */
  reasons?: string[];
  existing: DuplicateRecord;
  incoming: DuplicateRecord;
  /** Contains data that needs the mergeRestricted permission to merge */
  restricted?: boolean;
  /** Set when this match has already been decided */
  decision?: DecisionInfo;
};

export type DuplicatePermissions = {
  merge?: boolean;
  keepSeparate?: boolean;
  escalate?: boolean;
  /** Needed to merge matches marked restricted */
  mergeRestricted?: boolean;
};

export type DecisionPayload = {
  matchId: string;
  decision: MatchDecision;
  /** For merges: the existing record that stays */
  survivorId?: string;
  /** For merges: the incoming record folded into the survivor */
  mergedRecordId?: string;
  /** For merges: the final value of every field */
  mergedValues?: Record<string, string>;
  note: string;
  decidedBy?: string;
};

type Props = {
  matches?: DuplicateMatch[];
  /** Fields to compare. When omitted, every field found in the records is used. */
  fields?: MatchField[];
  /** What the current person is allowed to do. Everything is denied by default. */
  permissions?: DuplicatePermissions;
  /** Field used as the title of each match in the queue */
  titleKey?: string;
  /** Who escalations go to */
  escalateTo?: string;
  currentUser?: string;
  onDecide?: (payload: DecisionPayload) => Promise<void>;
};

/* ---------------------------- Helpers ---------------------------- */

const NO_MATCHES: DuplicateMatch[] = [];
const NO_FIELDS: MatchField[] = [];
const NO_PERMISSIONS: DuplicatePermissions = {};

const DECISION_LABEL: Record<MatchDecision, string> = {
  merge: "Merged",
  keep_separate: "Kept separate",
  escalate: "Escalated",
};

const DECISION_BADGE: Record<MatchDecision, string> = {
  merge: "bg-orange-500/20 text-orange-300",
  keep_separate: "bg-zinc-700/60 text-zinc-200",
  escalate: "bg-yellow-400/15 text-yellow-200",
};

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";

/* --------------------------- Component --------------------------- */

export default function DuplicateReview({
  matches = NO_MATCHES,
  fields = NO_FIELDS,
  permissions = NO_PERMISSIONS,
  titleKey,
  escalateTo = "a data steward",
  currentUser,
  onDecide,
}: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [action, setAction] = useState<
    Record<string, MatchDecision | undefined>
  >({});
  const [choices, setChoices] = useState<
    Record<string, Record<string, "existing" | "incoming">>
  >({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [local, setLocal] = useState<Record<string, DecisionInfo>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cols: MatchField[] = useMemo(() => {
    if (fields.length > 0) return fields;
    const keys = new Set<string>();
    for (const m of matches) {
      Object.keys(m.existing.values).forEach((k) => keys.add(k));
      Object.keys(m.incoming.values).forEach((k) => keys.add(k));
    }
    return [...keys].map((k) => ({ key: k, label: k }));
  }, [fields, matches]);

  const sorted = useMemo(
    () => [...matches].sort((a, b) => b.score - a.score),
    [matches],
  );
  const decisionOf = (m: DuplicateMatch): DecisionInfo | undefined =>
    local[m.id] ?? m.decision;

  const counts = useMemo(() => {
    const c = { pending: 0, merge: 0, keep_separate: 0, escalate: 0 };
    for (const m of sorted) {
      const d = local[m.id] ?? m.decision;
      if (!d) c.pending++;
      else c[d.type]++;
    }
    return c;
  }, [sorted, local]);

  const queue =
    filter === "pending" ? sorted.filter((m) => !decisionOf(m)) : sorted;
  const selected =
    sorted.find((m) => m.id === selectedId) ??
    sorted.find((m) => !decisionOf(m)) ??
    sorted[0];

  const keyForTitle = titleKey ?? cols[0]?.key;
  const titleOf = (m: DuplicateMatch) =>
    (keyForTitle &&
      (m.incoming.values[keyForTitle] || m.existing.values[keyForTitle])) ||
    m.incoming.id;

  /* --------------------------- Permissions --------------------------- */

  const anyPermission = !!(
    permissions.merge ||
    permissions.keepSeparate ||
    permissions.escalate
  );

  /** Returns null when allowed, or the reason it is not */
  function blockedReason(a: MatchDecision, m: DuplicateMatch): string | null {
    if (a === "merge") {
      if (!permissions.merge) return "You don't have permission to merge.";
      if (m.restricted && !permissions.mergeRestricted)
        return "This match has restricted data. Escalate it for approval.";
    }
    if (a === "keep_separate" && !permissions.keepSeparate)
      return "You don't have permission to keep records separate.";
    if (a === "escalate" && !permissions.escalate)
      return "You don't have permission to escalate.";
    return null;
  }

  /* ---------------------------- Merge logic ---------------------------- */

  const differs = (m: DuplicateMatch, key: string) =>
    (m.existing.values[key] ?? "").trim() !==
    (m.incoming.values[key] ?? "").trim();

  const choiceFor = (m: DuplicateMatch, key: string): "existing" | "incoming" =>
    choices[m.id]?.[key] ??
    ((m.existing.values[key] ?? "").trim() ? "existing" : "incoming");

  const mergedValues = (m: DuplicateMatch): Record<string, string> =>
    Object.fromEntries(
      cols.map((c) => [
        c.key,
        choiceFor(m, c.key) === "existing"
          ? (m.existing.values[c.key] ?? "")
          : (m.incoming.values[c.key] ?? ""),
      ]),
    );

  /* ------------------------------ Actions ------------------------------ */

  async function submit(m: DuplicateMatch) {
    const decision = action[m.id];
    if (!decision || blockedReason(decision, m)) return;
    const note = (notes[m.id] ?? "").trim();
    if (decision === "escalate" && !note) return;

    setBusy(m.id);
    setError(null);
    try {
      await onDecide?.({
        matchId: m.id,
        decision,
        ...(decision === "merge"
          ? {
              survivorId: m.existing.id,
              mergedRecordId: m.incoming.id,
              mergedValues: mergedValues(m),
            }
          : {}),
        note,
        decidedBy: currentUser,
      });
      setLocal((prev) => ({
        ...prev,
        [m.id]: {
          type: decision,
          by: currentUser,
          at: new Date().toISOString(),
          note,
        },
      }));
      // Move on to the next match that still needs a decision
      const next = sorted.find((x) => x.id !== m.id && !decisionOf(x));
      if (next) setSelectedId(next.id);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The decision could not be saved. Try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  /* ----------------------------- Derived UI ----------------------------- */

  const mode: "empty" | "viewOnly" | "review" | "done" =
    sorted.length === 0
      ? "empty"
      : counts.pending === 0
        ? "done"
        : !anyPermission
          ? "viewOnly"
          : "review";

  const limits = [
    !permissions.merge && "merge records",
    !permissions.keepSeparate && "keep records separate",
    !permissions.escalate && "escalate",
  ].filter(Boolean) as string[];

  const headline = {
    empty: "No possible duplicates",
    viewOnly: "View only",
    review: `${plural(counts.pending, "possible duplicate needs", "possible duplicates need")} a decision`,
    done: `All ${sorted.length} ${sorted.length === 1 ? "match is" : "matches are"} reviewed`,
  }[mode];

  const subline = {
    empty: "Matches from your import will appear here.",
    viewOnly:
      "Your role can't make decisions on duplicate matches. Ask an admin for access.",
    review:
      limits.length > 0
        ? `Your role can't ${limits.join(", ")}.`
        : "You can merge, keep separate or escalate each match.",
    done: "Nothing is waiting for review.",
  }[mode];

  const tone = {
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    viewOnly: "border-red-500/50 bg-red-500/10 text-red-300",
    review: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    done: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  const scoreTone = (s: number) =>
    s >= 90
      ? "bg-orange-500 text-black"
      : s >= 70
        ? "bg-yellow-400/20 text-yellow-200"
        : "bg-zinc-800 text-zinc-300";

  const actions: { id: MatchDecision; title: string; hint: string }[] = [
    { id: "merge", title: "Merge", hint: "Combine into the existing record" },
    {
      id: "keep_separate",
      title: "Keep separate",
      hint: "These are different records",
    },
    { id: "escalate", title: "Escalate", hint: `Send to ${escalateTo}` },
  ];

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Review possible duplicates"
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
              label: "Waiting for decision",
              value: counts.pending,
              cls: counts.pending > 0 ? "text-yellow-300" : "text-white",
            },
            { label: "Merged", value: counts.merge, cls: "text-orange-400" },
            {
              label: "Kept separate",
              value: counts.keep_separate,
              cls: "text-white",
            },
            { label: "Escalated", value: counts.escalate, cls: "text-white" },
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

      {mode !== "empty" && selected && (
        <div className="mt-8 grid flex-1 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
          {/* Queue */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-white">Matches</h3>
              <div
                role="group"
                aria-label="Filter matches"
                className="flex overflow-hidden rounded-md border border-zinc-700 text-xs"
              >
                {(["pending", "all"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={`px-3 py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400 ${
                      filter === f
                        ? "bg-orange-500 font-semibold text-black"
                        : "text-zinc-300 hover:bg-zinc-900"
                    }`}
                  >
                    {f === "pending" ? "Waiting" : "All"}
                  </button>
                ))}
              </div>
            </div>

            <ul className="mt-3 max-h-[32rem] divide-y divide-zinc-800 overflow-y-auto rounded-xl border border-zinc-800">
              {queue.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-zinc-500">
                  Nothing is waiting for a decision.
                </li>
              )}
              {queue.map((m) => {
                const d = decisionOf(m);
                const active = m.id === selected.id;
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(m.id);
                        setError(null);
                      }}
                      aria-current={active ? "true" : undefined}
                      className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-400 ${
                        active ? "bg-orange-500/10" : "hover:bg-zinc-900"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-white">
                          {titleOf(m)}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-zinc-400">
                          {m.reasons?.[0] ?? "Possible match"}
                        </span>
                        {d && (
                          <span
                            className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${DECISION_BADGE[d.type]}`}
                          >
                            {DECISION_LABEL[d.type]}
                          </span>
                        )}
                      </span>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold tabular-nums ${scoreTone(m.score)}`}
                      >
                        {Math.round(m.score)}%
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Detail */}
          <div className="min-w-0">
            {(() => {
              const m = selected;
              const d = decisionOf(m);
              const chosen = action[m.id];
              const note = notes[m.id] ?? "";
              const isMerge = chosen === "merge" && !d;
              const saving = busy === m.id;
              const needsNote = chosen === "escalate" && !note.trim();
              const diffCount = cols.filter((c) => differs(m, c.key)).length;

              return (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-base font-semibold text-white">
                      {titleOf(m)}
                    </h3>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold tabular-nums ${scoreTone(m.score)}`}
                    >
                      {Math.round(m.score)}% match
                    </span>
                    {m.restricted && (
                      <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-300">
                        Restricted data
                      </span>
                    )}
                  </div>

                  {(m.reasons?.length ?? 0) > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {m.reasons!.map((r) => (
                        <li
                          key={r}
                          className="rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs text-zinc-300"
                        >
                          {r}
                        </li>
                      ))}
                    </ul>
                  )}

                  {d && (
                    <div
                      className="mt-4 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm"
                      role="status"
                    >
                      <p className="font-medium text-white">
                        {DECISION_LABEL[d.type]}
                        {d.by ? ` by ${d.by}` : ""}
                        {d.at ? ` on ${formatDate(d.at)}` : ""}
                      </p>
                      {d.note && (
                        <p className="mt-1 text-zinc-400">Note: {d.note}</p>
                      )}
                    </div>
                  )}

                  {/* Comparison */}
                  <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-800">
                    <table className="min-w-full text-left text-sm">
                      <thead className="bg-zinc-900 text-xs text-zinc-400">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Field</th>
                          <th className="px-4 py-2.5 font-medium">
                            {m.existing.label ?? "Existing record"}
                            {m.existing.source && (
                              <span className="block font-normal text-zinc-500">
                                {m.existing.source}
                              </span>
                            )}
                          </th>
                          <th className="px-4 py-2.5 font-medium">
                            {m.incoming.label ?? "Incoming record"}
                            {m.incoming.source && (
                              <span className="block font-normal text-zinc-500">
                                {m.incoming.source}
                              </span>
                            )}
                          </th>
                          {isMerge && (
                            <th className="px-4 py-2.5 font-medium text-orange-300">
                              Merged result
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {cols.map((c) => {
                          const ex = m.existing.values[c.key] ?? "";
                          const inc = m.incoming.values[c.key] ?? "";
                          const diff = differs(m, c.key);
                          const pick = choiceFor(m, c.key);
                          const show = (v: string) =>
                            v || (
                              <span className="italic text-zinc-600">
                                (empty)
                              </span>
                            );
                          const cell = (
                            side: "existing" | "incoming",
                            v: string,
                          ) =>
                            isMerge && diff ? (
                              <label className="flex cursor-pointer items-center gap-2">
                                <input
                                  type="radio"
                                  name={`${m.id}-${c.key}`}
                                  checked={pick === side}
                                  onChange={() =>
                                    setChoices((p) => ({
                                      ...p,
                                      [m.id]: { ...p[m.id], [c.key]: side },
                                    }))
                                  }
                                  className="h-4 w-4 accent-orange-500"
                                />
                                <span className="text-white">{show(v)}</span>
                              </label>
                            ) : (
                              <span
                                className={
                                  diff ? "text-white" : "text-zinc-400"
                                }
                              >
                                {show(v)}
                              </span>
                            );
                          return (
                            <tr
                              key={c.key}
                              className={diff ? "bg-yellow-400/5" : ""}
                            >
                              <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                                {c.label}
                                {diff && (
                                  <span className="ml-2 rounded bg-yellow-400/15 px-1.5 py-0.5 text-[11px] text-yellow-200">
                                    Differs
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {cell("existing", ex)}
                              </td>
                              <td className="px-4 py-3">
                                {cell("incoming", inc)}
                              </td>
                              {isMerge && (
                                <td className="px-4 py-3 text-orange-200">
                                  {show(pick === "existing" ? ex : inc)}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">
                    {diffCount === 0
                      ? "All compared fields are identical."
                      : `${plural(diffCount, "field differs", "fields differ")}.`}
                  </p>

                  {/* Decision */}
                  {!d && (
                    <div className="mt-6">
                      <h4 className="text-sm font-semibold text-white">
                        Your decision
                      </h4>
                      <div
                        role="radiogroup"
                        aria-label="Decision"
                        className="mt-3 grid gap-3 sm:grid-cols-3"
                      >
                        {actions.map((a) => {
                          const reason = blockedReason(a.id, m);
                          const on = chosen === a.id;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              disabled={!!reason}
                              onClick={() =>
                                setAction((p) => ({ ...p, [m.id]: a.id }))
                              }
                              className={`rounded-xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed ${
                                reason
                                  ? "border-zinc-800 opacity-60"
                                  : on
                                    ? "border-orange-500 bg-orange-500/10"
                                    : "border-zinc-800 hover:border-orange-500/50"
                              }`}
                            >
                              <span className="block text-sm font-semibold text-white">
                                {a.title}
                              </span>
                              <span
                                className={`mt-1 block text-xs ${reason ? "text-red-300" : "text-zinc-400"}`}
                              >
                                {reason ?? a.hint}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {!anyPermission && (
                        <p className="mt-3 text-sm text-zinc-400">
                          You can review this match but not decide it.
                        </p>
                      )}

                      {chosen && (
                        <div className="mt-4 max-w-xl">
                          {chosen === "merge" && (
                            <p className="mb-3 text-sm text-zinc-400">
                              Pick the value to keep for each highlighted field
                              above. The existing record stays and the incoming
                              row is merged into it.
                            </p>
                          )}
                          <label
                            htmlFor={`note-${m.id}`}
                            className="text-sm font-medium text-white"
                          >
                            {chosen === "escalate"
                              ? "Why does this need a second opinion?"
                              : "Note (optional)"}
                          </label>
                          <textarea
                            id={`note-${m.id}`}
                            rows={3}
                            value={note}
                            onChange={(e) =>
                              setNotes((p) => ({
                                ...p,
                                [m.id]: e.target.value,
                              }))
                            }
                            aria-required={chosen === "escalate"}
                            className="mt-1.5 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                          />
                        </div>
                      )}

                      {error && (
                        <p className="mt-3 text-sm text-red-400" role="alert">
                          {error}
                        </p>
                      )}

                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={() => submit(m)}
                          disabled={!chosen || needsNote || saving}
                          className={btnPrimary}
                        >
                          {saving
                            ? "Saving…"
                            : chosen === "merge"
                              ? "Merge records"
                              : chosen === "keep_separate"
                                ? "Keep separate"
                                : chosen === "escalate"
                                  ? `Escalate to ${escalateTo}`
                                  : "Choose a decision"}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}
    </section>
  );
}
