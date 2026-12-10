"use client";

import { useMemo, useRef, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type TargetField = {
  key: string;
  label: string;
  required?: boolean;
  /** Other column names that should auto-match this field */
  aliases?: string[];
};

export type DataSource = {
  id: string;
  name: string;
  description?: string;
  fields: TargetField[];
};

export type ImportPayload = {
  batchName: string;
  file: File;
  dataSourceId: string;
  /** targetFieldKey -> column name in the uploaded file */
  mapping: Record<string, string>;
  rowCount: number;
};

type Props = {
  dataSources?: DataSource[];
  onSubmit?: (payload: ImportPayload) => Promise<{ batchId?: string } | void>;
  maxFileSizeMB?: number;
};

/* ------------------------- Sample sources ------------------------- */

export const SAMPLE_DATA_SOURCES: DataSource[] = [
  {
    id: "employees",
    name: "Employees",
    description: "Create or update employee records",
    fields: [
      {
        key: "employeeId",
        label: "Employee ID",
        required: true,
        aliases: ["emp id", "id"],
      },
      {
        key: "fullName",
        label: "Full name",
        required: true,
        aliases: ["name"],
      },
      {
        key: "email",
        label: "Email",
        required: true,
        aliases: ["email address"],
      },
      { key: "department", label: "Department", aliases: ["dept"] },
      {
        key: "joiningDate",
        label: "Joining date",
        aliases: ["doj", "start date"],
      },
    ],
  },
  {
    id: "invoices",
    name: "Invoices",
    description: "Import vendor invoices for reconciliation",
    fields: [
      {
        key: "invoiceNo",
        label: "Invoice number",
        required: true,
        aliases: ["invoice id", "inv no"],
      },
      { key: "vendor", label: "Vendor", required: true, aliases: ["supplier"] },
      {
        key: "amount",
        label: "Amount",
        required: true,
        aliases: ["total", "invoice amount"],
      },
      { key: "gstNumber", label: "GST number", aliases: ["gstin"] },
      { key: "dueDate", label: "Due date" },
    ],
  },
];

/* ---------------------------- Helpers ---------------------------- */

const STEPS = [
  "Upload file",
  "Data source",
  "Map columns",
  "Review and submit",
] as const;

function parseDelimited(input: string, delimiter: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function autoMap(
  fields: TargetField[],
  headers: string[],
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const f of fields) {
    const candidates = [f.key, f.label, ...(f.aliases ?? [])].map(normalize);
    const match = headers.find((h) => candidates.includes(normalize(h)));
    result[f.key] = match ?? "";
  }
  return result;
}

const inputClass =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400";

/* --------------------------- Component --------------------------- */

export default function ImportBatchWizard({
  dataSources = SAMPLE_DATA_SOURCES,
  onSubmit,
  maxFileSizeMB = 10,
}: Props) {
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [sourceId, setSourceId] = useState<string>("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [batchName, setBatchName] = useState("");

  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | undefined>();

  const inputRef = useRef<HTMLInputElement>(null);

  const source = dataSources.find((d) => d.id === sourceId);

  const requiredMissing = useMemo(
    () =>
      source ? source.fields.filter((f) => f.required && !mapping[f.key]) : [],
    [source, mapping],
  );

  const canNext =
    step === 0
      ? !!file && !fileError
      : step === 1
        ? !!source
        : step === 2
          ? requiredMissing.length === 0
          : batchName.trim().length > 0;

  /* ----------------------------- Actions ----------------------------- */

  async function handleFile(f: File | undefined) {
    if (!f) return;
    setFileError(null);

    if (!/\.(csv|tsv|txt)$/i.test(f.name)) {
      setFileError("Upload a .csv or .tsv file.");
      return;
    }
    if (f.size > maxFileSizeMB * 1024 * 1024) {
      setFileError(
        `File is larger than ${maxFileSizeMB} MB. Split it into smaller files.`,
      );
      return;
    }

    const text = await f.text();
    const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
    const delimiter =
      /\.tsv$/i.test(f.name) ||
      firstLine.split("\t").length > firstLine.split(",").length
        ? "\t"
        : ",";
    const parsed = parseDelimited(text, delimiter);

    if (parsed.length < 2) {
      setFileError("The file needs a header row and at least one data row.");
      return;
    }

    const [head, ...body] = parsed;
    const cleanHeaders = head.map((h) => h.trim());
    setFile(f);
    setHeaders(cleanHeaders);
    setRows(body);
    setBatchName(f.name.replace(/\.[^.]+$/, ""));
    // Re-run auto-mapping if a source was already chosen
    if (source) setMapping(autoMap(source.fields, cleanHeaders));
  }

  function chooseSource(id: string) {
    setSourceId(id);
    const s = dataSources.find((d) => d.id === id);
    if (s) setMapping(autoMap(s.fields, headers));
  }

  async function submit() {
    if (!file || !source) return;
    setStatus("submitting");
    setSubmitError(null);
    try {
      const res = await onSubmit?.({
        batchName: batchName.trim(),
        file,
        dataSourceId: source.id,
        mapping,
        rowCount: rows.length,
      });
      setBatchId(res?.batchId);
      setStatus("success");
    } catch (e) {
      setSubmitError(
        e instanceof Error
          ? e.message
          : "The import could not be submitted. Try again.",
      );
      setStatus("error");
    }
  }

  function reset() {
    setStep(0);
    setFile(null);
    setHeaders([]);
    setRows([]);
    setSourceId("");
    setMapping({});
    setBatchName("");
    setStatus("idle");
    setSubmitError(null);
    setBatchId(undefined);
    setFileError(null);
  }

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Import batch"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      {/* Stepper */}
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-3">
        {STEPS.map((label, i) => {
          const done = i < step || status === "success";
          const current = i === step && status !== "success";
          return (
            <li key={label} className="flex items-center gap-2">
              <button
                type="button"
                disabled={
                  i > step || status === "submitting" || status === "success"
                }
                onClick={() => setStep(i)}
                aria-current={current ? "step" : undefined}
                className="flex items-center gap-2 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-default"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    done
                      ? "bg-orange-500 text-black"
                      : current
                        ? "border-2 border-orange-500 text-orange-400"
                        : "border border-zinc-700 text-zinc-500"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span
                  className={`text-sm ${current ? "font-semibold text-white" : done ? "text-zinc-300" : "text-zinc-500"}`}
                >
                  {label}
                </span>
              </button>
              {i < STEPS.length - 1 && (
                <span className="mx-1 hidden h-px w-8 bg-zinc-800 sm:block" />
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-8 flex-1">
        {/* Success */}
        {status === "success" && (
          <div
            className="rounded-xl border border-orange-500/50 bg-orange-500/10 p-6 text-orange-200"
            role="status"
          >
            <p className="text-xl font-semibold">Import batch submitted</p>
            <p className="mt-1 text-sm opacity-80">
              {rows.length} rows from {file?.name} are queued for {source?.name}
              .{batchId && ` Batch ID: ${batchId}.`}
            </p>
            <button
              type="button"
              onClick={reset}
              className="mt-5 rounded-md bg-orange-500 px-4 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
            >
              Start another import
            </button>
          </div>
        )}

        {/* Step 1: upload */}
        {status !== "success" && step === 0 && (
          <div>
            <h2 className="text-lg font-semibold text-white">
              Upload your source file
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              CSV or TSV, up to {maxFileSizeMB} MB. The first row must contain
              column names.
            </p>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFile(e.dataTransfer.files[0]);
              }}
              className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-orange-400 ${
                dragging
                  ? "border-orange-400 bg-orange-500/10"
                  : "border-zinc-700 hover:border-orange-500/60"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.tsv,.txt"
                className="sr-only"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <span className="text-base font-medium text-white">
                {file ? file.name : "Drop a file here or click to browse"}
              </span>
              <span className="mt-1 text-sm text-zinc-400">
                {file
                  ? `${rows.length} rows, ${headers.length} columns. Click to replace.`
                  : "No file selected"}
              </span>
            </label>

            {fileError && (
              <p className="mt-3 text-sm text-red-400" role="alert">
                {fileError}
              </p>
            )}

            {file && !fileError && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-white">
                  Preview (first 5 rows)
                </h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-zinc-800">
                  <table className="min-w-full text-left text-xs">
                    <thead className="bg-zinc-900 text-zinc-300">
                      <tr>
                        {headers.map((h, i) => (
                          <th
                            key={i}
                            className="whitespace-nowrap px-3 py-2 font-medium"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800 text-zinc-400">
                      {rows.slice(0, 5).map((r, ri) => (
                        <tr key={ri}>
                          {headers.map((_, ci) => (
                            <td
                              key={ci}
                              className="whitespace-nowrap px-3 py-2"
                            >
                              {r[ci] ?? ""}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: data source */}
        {status !== "success" && step === 1 && (
          <div>
            <h2 className="text-lg font-semibold text-white">
              Select a data source
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Choose where this data should be imported.
            </p>
            <div
              role="radiogroup"
              aria-label="Data source"
              className="mt-5 grid gap-3 sm:grid-cols-2"
            >
              {dataSources.map((d) => {
                const selected = d.id === sourceId;
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => chooseSource(d.id)}
                    className={`rounded-xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                      selected
                        ? "border-orange-500 bg-orange-500/10"
                        : "border-zinc-800 hover:border-orange-500/50"
                    }`}
                  >
                    <span className="block text-base font-semibold text-white">
                      {d.name}
                    </span>
                    {d.description && (
                      <span className="mt-1 block text-sm text-zinc-400">
                        {d.description}
                      </span>
                    )}
                    <span className="mt-3 block text-xs text-zinc-500">
                      {d.fields.length} fields,{" "}
                      {d.fields.filter((f) => f.required).length} required
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: map columns */}
        {status !== "success" && step === 2 && source && (
          <div>
            <h2 className="text-lg font-semibold text-white">Map columns</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Match each {source.name} field to a column from your file. We
              matched what we could by name.
            </p>

            <div className="mt-5 overflow-x-auto rounded-xl border border-zinc-800">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-zinc-900 text-xs text-zinc-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Field</th>
                    <th className="px-4 py-2.5 font-medium">
                      Column in your file
                    </th>
                    <th className="px-4 py-2.5 font-medium">Sample value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {source.fields.map((f) => {
                    const col = mapping[f.key];
                    const colIdx = col ? headers.indexOf(col) : -1;
                    const missing = f.required && !col;
                    return (
                      <tr key={f.key}>
                        <td className="px-4 py-3 align-middle">
                          <label
                            htmlFor={`map-${f.key}`}
                            className="font-medium text-white"
                          >
                            {f.label}
                          </label>
                          {f.required && (
                            <span className="ml-2 rounded bg-orange-500/20 px-1.5 py-0.5 text-[11px] font-medium text-orange-300">
                              Required
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            id={`map-${f.key}`}
                            value={col}
                            onChange={(e) =>
                              setMapping((m) => ({
                                ...m,
                                [f.key]: e.target.value,
                              }))
                            }
                            aria-invalid={missing}
                            className={`${inputClass} min-w-[12rem] ${missing ? "border-red-500/70" : ""}`}
                          >
                            <option value="">
                              {f.required
                                ? "Select a column"
                                : "Skip this field"}
                            </option>
                            {headers.map((h, i) => (
                              <option key={i} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="max-w-[14rem] truncate px-4 py-3 text-zinc-400">
                          {colIdx >= 0 ? rows[0]?.[colIdx] || "(empty)" : "-"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {requiredMissing.length > 0 && (
              <p className="mt-3 text-sm text-red-400" role="alert">
                Map the required{" "}
                {requiredMissing.length === 1 ? "field" : "fields"}:{" "}
                {requiredMissing.map((f) => f.label).join(", ")}.
              </p>
            )}
          </div>
        )}

        {/* Step 4: review + submit */}
        {status !== "success" && step === 3 && source && file && (
          <div>
            <h2 className="text-lg font-semibold text-white">
              Review and submit
            </h2>

            <div className="mt-5 max-w-md">
              <label
                htmlFor="batch-name"
                className="text-sm font-medium text-white"
              >
                Batch name
              </label>
              <input
                id="batch-name"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className={`${inputClass} mt-1.5`}
              />
            </div>

            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
              {[
                { k: "File", v: file.name },
                { k: "Rows to import", v: String(rows.length) },
                { k: "Data source", v: source.name },
              ].map((x) => (
                <div
                  key={x.k}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3"
                >
                  <dt className="text-xs text-zinc-400">{x.k}</dt>
                  <dd className="mt-1 truncate text-lg font-semibold text-white">
                    {x.v}
                  </dd>
                </div>
              ))}
            </dl>

            <h3 className="mt-6 text-sm font-semibold text-white">
              Column mapping
            </h3>
            <ul className="mt-2 divide-y divide-zinc-800 rounded-xl border border-zinc-800 text-sm">
              {source.fields.map((f) => (
                <li
                  key={f.key}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <span className="text-zinc-300">{f.label}</span>
                  <span
                    className={
                      mapping[f.key] ? "text-orange-300" : "text-zinc-500"
                    }
                  >
                    {mapping[f.key] || "Skipped"}
                  </span>
                </li>
              ))}
            </ul>

            {status === "error" && submitError && (
              <p className="mt-4 text-sm text-red-400" role="alert">
                {submitError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Footer navigation */}
      {status !== "success" && (
        <div className="mt-8 flex items-center justify-between border-t border-zinc-800 pt-5">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || status === "submitting"}
            className="rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:opacity-40"
          >
            Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              disabled={!canNext}
              className="rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!canNext || status === "submitting"}
              className="rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {status === "submitting" ? "Submitting…" : "Submit import batch"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
