/**
 * QualityScorecard
 *
 * Scores data quality from RATES only: completeness, valid fields, duplicate rate
 * and reviewer acceptance. Volume (how many records were submitted) is shown for
 * context but never changes the score, so sending more records cannot raise it.
 *
 * No hooks or event handlers, so it works in server and client components.
 */

/* ----------------------------- Types ----------------------------- */

export type QualityData = {
  /** Records submitted. Shown as context, never scored. */
  totalRecords: number;
  /** Required cells that should have a value, and how many do */
  requiredFields: { expected: number; filled: number };
  /** Fields that were checked against format rules, and how many passed */
  validFields: { checked: number; valid: number };
  /** Records flagged as possible duplicates (out of totalRecords) */
  duplicates: { flagged: number };
  /** Records a reviewer looked at, and how many they accepted */
  review: { reviewed: number; accepted: number };
};

export type QualityTargets = {
  /** Minimum, 0 to 1 */
  completeness: number;
  /** Minimum, 0 to 1 */
  validity: number;
  /** Maximum, 0 to 1 */
  duplicateRate: number;
  /** Minimum, 0 to 1 */
  acceptance: number;
};

export type QualityWeights = {
  completeness: number;
  validity: number;
  duplicates: number;
  acceptance: number;
};

type Props = {
  data?: QualityData;
  /** Same measures for the previous period, used to show the change */
  previous?: QualityData;
  /** e.g. "Invoice import #204" or "Last 30 days" */
  label?: string;
  targets?: Partial<QualityTargets>;
  weights?: Partial<QualityWeights>;
  /** A measure based on fewer items than this is marked provisional */
  minSample?: number;
  /** Warn when fewer than this share of records were reviewed (0 to 1) */
  minReviewCoverage?: number;
};

const DEFAULT_TARGETS: QualityTargets = {
  completeness: 0.95,
  validity: 0.95,
  duplicateRate: 0.03,
  acceptance: 0.9,
};

const DEFAULT_WEIGHTS: QualityWeights = {
  completeness: 0.3,
  validity: 0.3,
  duplicates: 0.2,
  acceptance: 0.2,
};

/* ---------------------------- Helpers ---------------------------- */

type MetricKey = "completeness" | "validity" | "duplicates" | "acceptance";

type Metric = {
  key: MetricKey;
  label: string;
  unit: string;
  num: number;
  den: number;
  /** 0 to 1, or null when there is nothing to measure */
  rate: number | null;
  /** Higher is better for every measure except duplicates */
  lowerIsBetter: boolean;
  target: number;
  weight: number;
};

const rateOf = (num: number, den: number) =>
  den > 0 ? Math.min(1, Math.max(0, num / den)) : null;
const fmtPct = (r: number | null, digits = 1) =>
  r === null ? "-" : `${(r * 100).toFixed(digits)}%`;
const fmtNum = (n: number) => n.toLocaleString("en-IN");
const plural = (n: number, one: string, many: string) =>
  `${fmtNum(n)} ${n === 1 ? one : many}`;

function buildMetrics(
  d: QualityData,
  t: QualityTargets,
  w: QualityWeights,
): Metric[] {
  return [
    {
      key: "completeness",
      label: "Completeness",
      unit: "required fields",
      num: d.requiredFields.filled,
      den: d.requiredFields.expected,
      lowerIsBetter: false,
      target: t.completeness,
      weight: w.completeness,
    },
    {
      key: "validity",
      label: "Valid fields",
      unit: "fields checked",
      num: d.validFields.valid,
      den: d.validFields.checked,
      lowerIsBetter: false,
      target: t.validity,
      weight: w.validity,
    },
    {
      key: "duplicates",
      label: "Duplicate rate",
      unit: "records",
      num: d.duplicates.flagged,
      den: d.totalRecords,
      lowerIsBetter: true,
      target: t.duplicateRate,
      weight: w.duplicates,
    },
    {
      key: "acceptance",
      label: "Reviewer acceptance",
      unit: "reviewed records",
      num: d.review.accepted,
      den: d.review.reviewed,
      lowerIsBetter: false,
      target: t.acceptance,
      weight: w.acceptance,
    },
  ].map((m) => ({ ...m, rate: rateOf(m.num, m.den) }));
}

/** Weighted average of quality (duplicates flipped so higher is always better), 0 to 100. Volume is not an input. */
function compositeScore(metrics: Metric[]): number | null {
  const usable = metrics.filter((m) => m.rate !== null && m.weight > 0);
  const totalWeight = usable.reduce((a, m) => a + m.weight, 0);
  if (usable.length === 0 || totalWeight === 0) return null;
  const sum = usable.reduce(
    (a, m) => a + m.weight * (m.lowerIsBetter ? 1 - m.rate! : m.rate!),
    0,
  );
  return (sum / totalWeight) * 100;
}

/** Positive = on the good side of the target, negative = missed it (in percentage points) */
function marginOf(m: Metric): number | null {
  if (m.rate === null) return null;
  return (m.lowerIsBetter ? m.target - m.rate : m.rate - m.target) * 100;
}

/* --------------------------- Component --------------------------- */

export default function QualityScorecard({
  data,
  previous,
  label,
  targets,
  weights,
  minSample = 30,
  minReviewCoverage = 0.2,
}: Props) {
  const t = { ...DEFAULT_TARGETS, ...targets };
  const w = { ...DEFAULT_WEIGHTS, ...weights };

  const metrics = data ? buildMetrics(data, t, w) : [];
  const score = data ? compositeScore(metrics) : null;
  const prevScore = previous
    ? compositeScore(buildMetrics(previous, t, w))
    : null;
  const delta = score !== null && prevScore !== null ? score - prevScore : null;

  const missed = metrics
    .filter((m) => (marginOf(m) ?? 0) < 0)
    .sort((a, b) => marginOf(a)! - marginOf(b)!);
  const lowSample = metrics.filter((m) => m.rate !== null && m.den < minSample);
  const provisional =
    lowSample.length > 0 || (data?.totalRecords ?? 0) < minSample;

  const reviewCoverage =
    data && data.totalRecords > 0
      ? data.review.reviewed / data.totalRecords
      : null;
  const volumeChange =
    data && previous && previous.totalRecords > 0
      ? (data.totalRecords - previous.totalRecords) / previous.totalRecords
      : null;

  // ---- Derive the "mode" of the UI from the data ----
  const mode: "empty" | "poor" | "attention" | "met" =
    !data || score === null || data.totalRecords === 0
      ? "empty"
      : score < 70
        ? "poor"
        : missed.length > 0
          ? "attention"
          : "met";

  const headline = {
    empty: "No quality data yet",
    poor: "Quality is below the acceptable level",
    attention: `${plural(missed.length, "measure is", "measures are")} below target`,
    met: "All quality targets are met",
  }[mode];

  const subline = {
    empty: "Submit and review a batch to see how it scores.",
    poor: "Fix the measures marked below before sending more records.",
    attention:
      "The score is based on rates. Sending more records won't raise it.",
    met: "The score is based on rates, so it stays the same however many records you send.",
  }[mode];

  const tone = {
    empty: "border-zinc-700 bg-zinc-900 text-zinc-300",
    poor: "border-red-500/50 bg-red-500/10 text-red-300",
    attention: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    met: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  // Insights shown only when they apply
  const insights: string[] = [];
  if (
    data &&
    volumeChange !== null &&
    volumeChange > 0.1 &&
    delta !== null &&
    delta < -1
  ) {
    insights.push(
      `Volume rose ${Math.round(volumeChange * 100)}% but the quality score fell ${Math.abs(delta).toFixed(1)} points. More records don't raise the score.`,
    );
  }
  for (const m of missed) {
    const gap = Math.abs(marginOf(m)!).toFixed(1);
    insights.push(
      m.lowerIsBetter
        ? `${m.label} is ${gap} points above the ${fmtPct(m.target, 0)} limit.`
        : `${m.label} is ${gap} points below the ${fmtPct(m.target, 0)} target.`,
    );
  }
  for (const m of lowSample) {
    insights.push(
      `${m.label} rests on only ${plural(m.den, "item", "items")} (${m.unit}). Treat it as provisional until it reaches ${fmtNum(minSample)}.`,
    );
  }
  if (reviewCoverage !== null && reviewCoverage < minReviewCoverage) {
    insights.push(
      `Only ${fmtPct(reviewCoverage, 0)} of records were reviewed, so reviewer acceptance may not reflect the whole batch.`,
    );
  }

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Data quality scorecard"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      <div className={`rounded-xl border px-5 py-4 ${tone}`} role="status">
        {label && <p className="text-xs opacity-70">{label}</p>}
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{subline}</p>
      </div>

      {mode !== "empty" && data && score !== null && (
        <>
          {/* Score + volume, kept apart so volume is never mistaken for part of the score */}
          <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
              <p className="text-sm text-zinc-400">Quality score</p>
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <span className="text-5xl font-semibold tabular-nums text-orange-400">
                  {score.toFixed(1)}
                </span>
                <span className="text-lg text-zinc-500">out of 100</span>
                {provisional && (
                  <span className="rounded bg-yellow-400/15 px-2 py-0.5 text-xs font-medium text-yellow-200">
                    Provisional, small sample
                  </span>
                )}
              </div>
              {delta !== null && (
                <p
                  className={`mt-2 text-sm ${delta >= 0 ? "text-orange-300" : "text-red-300"}`}
                >
                  {Math.abs(delta) < 0.05
                    ? "No change from the previous period"
                    : `${delta > 0 ? "Up" : "Down"} ${Math.abs(delta).toFixed(1)} points from the previous period`}
                </p>
              )}
              <p className="mt-3 text-xs text-zinc-500">
                Built from the four measures below, weighted. Volume is not part
                of it.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
              <p className="text-sm text-zinc-400">
                Volume (context only, not scored)
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-3">
                <div>
                  <dt className="text-xs text-zinc-500">Records submitted</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">
                    {fmtNum(data.totalRecords)}
                  </dd>
                  {volumeChange !== null && (
                    <dd className="text-xs text-zinc-500">
                      {volumeChange >= 0 ? "+" : "-"}
                      {Math.abs(Math.round(volumeChange * 100))}% vs previous
                    </dd>
                  )}
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Records reviewed</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">
                    {fmtNum(data.review.reviewed)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Review coverage</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">
                    {fmtPct(reviewCoverage, 0)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* The four measures */}
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {metrics.map((m) => {
              const margin = marginOf(m);
              const met = margin !== null && margin >= 0;
              const far = margin !== null && margin < -5;
              const barTone =
                margin === null
                  ? "bg-zinc-700"
                  : met
                    ? "bg-orange-500"
                    : far
                      ? "bg-red-500"
                      : "bg-yellow-400";
              const share = Math.round(
                (m.weight / Object.values(w).reduce((a, b) => a + b, 0)) * 100,
              );
              return (
                <li
                  key={m.key}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        {m.label}
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {m.lowerIsBetter
                          ? "Lower is better"
                          : "Higher is better"}
                        , {share}% of score
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${
                        margin === null
                          ? "bg-zinc-800 text-zinc-400"
                          : met
                            ? "bg-orange-500/20 text-orange-300"
                            : far
                              ? "bg-red-500/15 text-red-300"
                              : "bg-yellow-400/15 text-yellow-200"
                      }`}
                    >
                      {margin === null
                        ? "No data"
                        : met
                          ? "Meets target"
                          : `${Math.abs(margin).toFixed(1)} pts ${m.lowerIsBetter ? "over" : "short"}`}
                    </span>
                  </div>

                  <p className="mt-3 text-3xl font-semibold tabular-nums text-white">
                    {fmtPct(m.rate)}
                  </p>

                  {/* Bar with a marker at the target */}
                  <div
                    className="relative mt-3 h-2 w-full rounded-full bg-zinc-800"
                    role="img"
                    aria-label={`${m.label} ${fmtPct(m.rate)}, target ${m.lowerIsBetter ? "at most" : "at least"} ${fmtPct(m.target, 0)}`}
                  >
                    <div
                      className={`h-full rounded-full ${barTone}`}
                      style={{ width: `${(m.rate ?? 0) * 100}%` }}
                    />
                    <div
                      className="absolute -top-1 h-4 w-0.5 bg-white"
                      style={{ left: `${m.target * 100}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">
                    Target: {m.lowerIsBetter ? "at most" : "at least"}{" "}
                    {fmtPct(m.target, 0)}
                  </p>

                  <p className="mt-3 text-xs text-zinc-400">
                    {m.den === 0
                      ? `No ${m.unit} to measure yet.`
                      : m.key === "duplicates"
                        ? `${fmtNum(m.num)} of ${fmtNum(m.den)} ${m.unit} flagged as possible duplicates`
                        : m.key === "acceptance"
                          ? `${fmtNum(m.num)} of ${fmtNum(m.den)} ${m.unit} accepted`
                          : `${fmtNum(m.num)} of ${fmtNum(m.den)} ${m.unit} ${m.key === "validity" ? "valid" : "filled"}`}
                    {m.rate !== null && m.den < minSample && (
                      <span className="ml-2 text-yellow-300">Small sample</span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>

          {insights.length > 0 && (
            <div className="mt-6">
              <h3 className="text-base font-semibold text-white">
                What needs attention
              </h3>
              <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-zinc-800 text-sm text-zinc-300">
                {insights.map((text) => (
                  <li key={text} className="px-4 py-3">
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <details className="mt-6 rounded-xl border border-zinc-800 px-4 py-3 text-sm text-zinc-400">
            <summary className="cursor-pointer text-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400">
              How the score works
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>
                Each measure is a rate: items that passed divided by items
                checked. Adding more records doesn't change a rate on its own.
              </li>
              <li>
                Duplicate rate is flipped, so fewer duplicates scores higher.
              </li>
              <li>
                The score is a weighted average of the four measures. A measure
                with no data is left out and the weights are rebalanced.
              </li>
              <li>
                Measures based on fewer than {fmtNum(minSample)} items are
                marked provisional.
              </li>
            </ul>
          </details>
        </>
      )}
    </section>
  );
}
