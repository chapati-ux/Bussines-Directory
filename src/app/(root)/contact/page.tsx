"use client";

import { useState } from "react";

type Status = "idle" | "sending" | "sent" | "error";

const topics = [
  "Request sample data",
  "Pricing and plans",
  "Partnership",
  "Something else",
];

const fieldClass =
  "mt-2 w-full rounded-md border border-neutral-700 bg-neutral-900 px-4 py-3 text-base text-white placeholder:text-neutral-500 focus-visible:border-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500";

export default function Contact() {
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus("sending");

    try {
      // Create an API route at app/api/contact/route.ts to receive this.
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!res.ok) throw new Error("Request failed");
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  return (
    <main className="w-full bg-black text-white">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-28 md:grid-cols-5 lg:px-8">
        {/* Intro */}
        <div className="md:col-span-2">
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Talk to us about <span className="text-orange-500">your data</span>
          </h1>
          <p className="mt-6 max-w-md text-base text-neutral-400 sm:text-lg">
            Tell us what kind of companies you are looking for and we will reply
            with a sample or an answer to your question.
          </p>
          <p className="mt-6 max-w-md text-base text-neutral-400">
            We usually reply within two business days.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6 md:col-span-3">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="text-sm font-semibold">
                Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                autoComplete="name"
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="email" className="text-sm font-semibold">
                Work email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="company" className="text-sm font-semibold">
                Company
              </label>
              <input
                id="company"
                name="company"
                type="text"
                autoComplete="organization"
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="topic" className="text-sm font-semibold">
                What is this about?
              </label>
              <select
                id="topic"
                name="topic"
                defaultValue={topics[0]}
                className={fieldClass}
              >
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="message" className="text-sm font-semibold">
              Message
            </label>
            <textarea
              id="message"
              name="message"
              rows={6}
              required
              placeholder="Which industries, regions or company sizes are you interested in?"
              className={fieldClass}
            />
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={status === "sending"}
              className="rounded-md bg-orange-500 px-6 py-3 text-base font-semibold text-black transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === "sending" ? "Sending..." : "Send message"}
            </button>

            <p
              role="status"
              aria-live="polite"
              className={`text-sm ${
                status === "error" ? "text-orange-500" : "text-neutral-400"
              }`}
            >
              {status === "sent" && "Thanks, we received your message."}
              {status === "error" && "Something went wrong. Please try again."}
            </p>
          </div>
        </form>
      </div>
    </main>
  );
}
