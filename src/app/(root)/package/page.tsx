import Link from "next/link";

// Placeholder packages. Replace names, prices and features with your real plans.
const packages = [
  {
    name: "Starter",
    summary: "Explore the directory and export small lists.",
    price: "$XX",
    period: "per month",
    features: [
      "Search and filter companies",
      "Limited exports each month",
      "CSV download",
      "Email support",
    ],
    cta: { label: "Get started", href: "/signup" },
    highlight: false,
  },
  {
    name: "Growth",
    summary: "Bulk company data for teams that prospect every week.",
    price: "$XX",
    period: "per month",
    features: [
      "Everything in Starter",
      "Bulk exports",
      "Saved searches and lists",
      "CRM-ready file formats",
      "Priority support",
    ],
    cta: { label: "Get started", href: "/signup" },
    highlight: true,
  },
  {
    name: "Enterprise",
    summary: "Custom volume and delivery for large teams.",
    price: "Custom",
    period: "talk to us",
    features: [
      "Everything in Growth",
      "Custom data volume",
      "Scheduled data delivery",
      "Dedicated contact",
    ],
    cta: { label: "Contact us", href: "/contact" },
    highlight: false,
  },
];

export default function Packages() {
  return (
    <main className="w-full bg-black text-white">
      {/* Intro */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Pick the package that fits{" "}
            <span className="text-orange-500">your growth</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base text-neutral-400 sm:text-lg">
            Start small, then move up when you need more company data.
          </p>
        </div>
      </section>

      {/* Packages */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-3 lg:px-8">
          {packages.map((p) => (
            <article
              key={p.name}
              className={`flex flex-col rounded-lg border p-6 sm:p-8 ${
                p.highlight
                  ? "border-orange-500 bg-neutral-900"
                  : "border-neutral-800"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold">{p.name}</h2>
                {p.highlight && (
                  <span className="rounded-full bg-orange-500 px-3 py-1 text-xs font-semibold text-black">
                    Most popular
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm text-neutral-400">{p.summary}</p>

              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-4xl font-bold tracking-tight">
                  {p.price}
                </span>
                <span className="text-sm text-neutral-500">{p.period}</span>
              </p>

              <ul className="mt-6 flex-1 space-y-3 border-t border-neutral-800 pt-6 text-sm text-neutral-300">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 stroke-orange-500"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 10.5l4 4 8-9" />
                    </svg>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={p.cta.href}
                className={`mt-8 rounded-md px-6 py-3 text-center text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black ${
                  p.highlight
                    ? "bg-orange-500 text-black hover:bg-orange-400"
                    : "border border-neutral-700 text-white hover:border-orange-500 hover:text-orange-500"
                }`}
              >
                {p.cta.label}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Sample data */}
      <section>
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="max-w-xl text-2xl font-bold tracking-tight sm:text-3xl">
            Not sure which one you need?
          </h2>
          <p className="max-w-xl text-base text-neutral-400">
            Ask for a sample of the data and we will help you choose.
          </p>
          <Link
            href="/contact"
            className="rounded-md border border-neutral-700 px-6 py-3 text-center text-base font-semibold text-white transition-colors hover:border-orange-500 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            Request sample data
          </Link>
        </div>
      </section>
    </main>
  );
}
