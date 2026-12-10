"use client";

import { useState } from "react";
import Link from "next/link";

type Status = "idle" | "sending" | "error";

const fieldClass =
  "mt-2 w-full rounded-md border border-neutral-700 bg-neutral-900 px-4 py-3 text-base text-white placeholder:text-neutral-500 focus-visible:border-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500";

export default function Login() {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus("sending");
    setMessage("");

    try {
      // Replace this with your auth provider (NextAuth, Clerk, Supabase, etc.)
      // or an API route at app/api/login/route.ts.
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });

      if (!res.ok) {
        setStatus("error");
        setMessage(
          res.status === 401
            ? "That email and password do not match."
            : "Something went wrong. Please try again.",
        );
        return;
      }

      // On success, send the person to their dashboard.
      window.location.href = "/dashboard";
    } catch {
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
    }
  }

  return (
    <main className="flex min-h-[calc(100svh-4rem)] w-full items-center justify-center bg-black px-4 py-16 text-white sm:px-6">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Log in to your account
        </h1>
        <p className="mt-3 text-base text-neutral-400">
          Pick up where you left off with your company data.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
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

          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="password" className="text-sm font-semibold">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-sm text-neutral-400 transition-colors hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className={fieldClass}
            />
          </div>

          <button
            type="submit"
            disabled={status === "sending"}
            className="w-full rounded-md bg-orange-500 px-6 py-3 text-base font-semibold text-black transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-not-allowed disabled:opacity-60"
          >
            {status === "sending" ? "Logging in..." : "Log in"}
          </button>

          <p
            role="status"
            aria-live="polite"
            className="min-h-5 text-sm text-red-400"
          >
            {status === "error" && message}
          </p>
        </form>

        <p className="mt-6 text-sm text-neutral-400">
          New here?{" "}
          <Link
            href="/signup"
            className="font-semibold text-white transition-colors hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
