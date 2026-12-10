"use client";

import { useState } from "react";

const CONTACT_FIELDS = ["email", "phone", "website", "linkedin"];
const STATUSES = ["new", "needs_review", "verified", "stale", "rejected"];

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 " +
  "focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30";
const labelClass = "block text-sm font-medium text-gray-700 mb-1";

export default function CompanyForm() {
  const [form, setForm] = useState({
    name: "",
    normalizedName: "",
    industry: "",
    address: "",
    city: "",
    state: "",
    permittedContactFields: [] as string[],
    sourceId: "",
    importBatchId: "",
    dataStatus: "new",
  });

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleContact(field: string) {
    setForm((f) => ({
      ...f,
      permittedContactFields: f.permittedContactFields.includes(field)
        ? f.permittedContactFields.filter((x) => x !== field)
        : [...f.permittedContactFields, field],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/companies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, updatedAt: new Date().toISOString() }),
    });
    alert(res.ok ? "Company saved" : "Failed to save");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto w-full max-w-xl space-y-4 rounded-lg border border-gray-200 bg-white p-6"
    >
      <h1 className="text-xl font-semibold text-gray-900">Add company</h1>

      <div>
        <label htmlFor="name" className={labelClass}>
          Company name
        </label>
        <input
          id="name"
          required
          className={inputClass}
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="normalizedName" className={labelClass}>
          Normalized name
        </label>
        <input
          id="normalizedName"
          required
          className={inputClass}
          value={form.normalizedName}
          onChange={(e) => update("normalizedName", e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="industry" className={labelClass}>
          Industry / category
        </label>
        <input
          id="industry"
          className={inputClass}
          value={form.industry}
          onChange={(e) => update("industry", e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="address" className={labelClass}>
          Address
        </label>
        <input
          id="address"
          className={inputClass}
          value={form.address}
          onChange={(e) => update("address", e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="city" className={labelClass}>
            City
          </label>
          <input
            id="city"
            className={inputClass}
            value={form.city}
            onChange={(e) => update("city", e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="state" className={labelClass}>
            State
          </label>
          <input
            id="state"
            className={inputClass}
            value={form.state}
            onChange={(e) => update("state", e.target.value)}
          />
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>Permitted contact fields</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {CONTACT_FIELDS.map((c) => (
            <label
              key={c}
              className="flex items-center gap-2 text-sm text-gray-700"
            >
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                checked={form.permittedContactFields.includes(c)}
                onChange={() => toggleContact(c)}
              />
              {c}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="sourceId" className={labelClass}>
            Source ID
          </label>
          <input
            id="sourceId"
            className={inputClass}
            value={form.sourceId}
            onChange={(e) => update("sourceId", e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="importBatchId" className={labelClass}>
            Import batch ID
          </label>
          <input
            id="importBatchId"
            className={inputClass}
            value={form.importBatchId}
            onChange={(e) => update("importBatchId", e.target.value)}
          />
        </div>
      </div>

      <div>
        <label htmlFor="dataStatus" className={labelClass}>
          Data status
        </label>
        <select
          id="dataStatus"
          className={inputClass}
          value={form.dataStatus}
          onChange={(e) => update("dataStatus", e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <button
        type="submit"
        className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
      >
        Save company
      </button>
    </form>
  );
}
