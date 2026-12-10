"use client";

import DataCorrections, {
  CorrectionField,
  CorrectionRow,
} from "../_components/DataCorrections";

const fields: CorrectionField[] = [
  { key: "employeeId", label: "Employee ID" }, // locked: no `permitted`
  {
    key: "email",
    label: "Email",
    permitted: true,
    required: true,
    standardize: ["trim", "lowercase"],
    pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
    patternMessage: "Enter a valid email address.",
  },
  {
    key: "department",
    label: "Department",
    permitted: true,
    options: ["HR", "Finance", "Engineering"],
    synonyms: { "hr dept": "HR", fin: "Finance", eng: "Engineering" },
  },
  {
    key: "joiningDate",
    label: "Joining date",
    permitted: true,
    standardize: ["trim", "dateDMY"],
    pattern: /^\d{2}\/\d{2}\/\d{4}$/,
    patternMessage: "Use DD/MM/YYYY.",
  },
];

const rows: CorrectionRow[] = [
  {
    id: "r4",
    row: 4,
    values: {
      employeeId: "E-104",
      email: " Asha@Corp.com ",
      department: "hr dept",
      joiningDate: "2026-03-05",
    },
  },
  {
    id: "r9",
    row: 9,
    values: {
      employeeId: "E-109",
      email: "",
      department: "Fin",
      joiningDate: "5.3.2026",
    },
  },
];

export default function DataCleaning() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <DataCorrections
        fields={fields}
        rows={rows}
        correctedBy="priya@corp.com"
        onSave={async ({ reason, corrections, rows }) => {
          const res = await fetch("/api/import-batches/123/corrections", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason, corrections, rows }),
          });
          if (!res.ok) throw new Error("Could not save corrections.");
        }}
      />
    </div>
  );
}
