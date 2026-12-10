import Link from "next/link";

// Placeholder reasons. Edit these so every claim is true for your business.
const reasons = [
  {
    title: "Data built for businesses",
    text: "Every record is a company, so you are not filtering through consumer listings to find the businesses you want.",
  },
  {
    title: "Bulk access, not one lookup at a time",
    text: "Filter the directory, then download the full result set in one step instead of copying records by hand.",
  },
  {
    title: "Ready for your tools",
    text: "Files are structured so they load cleanly into your CRM, spreadsheet or outreach tool.",
  },
  {
    title: "See it before you buy",
    text: "Ask for sample data first and check the quality yourself before you commit.",
  },
  {
    title: "A real person to talk to",
    text: "Send us a question and someone on the team replies, rather than a ticket queue.",
  },
];

const comparison = [
  {
    without: "Searching company by company across many sites",
    withUs: "One directory you can filter and export",
  },
  {
    without: "Lists that are out of date by the time you use them",
    withUs: "Records kept current on a schedule you can ask about",
  },
  {
    without: "Hours spent copying and cleaning data",
    withUs: "Clean files that are ready to import",
  },
];

export default function WhyChooseUs() {
  return (
    <main className="w-full bg-black text-white">
      {/* Intro */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Why teams choose us to{" "}
            <span className="text-orange-500">find their next partner</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base text-neutral-400 sm:text-lg">
            Finding the right business to work with should not take weeks. Here
            is what we do differently.
          </p>
        </div>
      </section>

      {/* Reasons */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            What sets us apart
          </h2>
          <ul className="mt-10 divide-y divide-neutral-800 border-y border-neutral-800">
            {reasons.map((r) => (
              <li
                key={r.title}
                className="grid gap-2 py-6 md:grid-cols-3 md:gap-10"
              >
                <h3 className="text-lg font-semibold">{r.title}</h3>
                <p className="text-base text-neutral-400 md:col-span-2">
                  {r.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Comparison */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Before and after
          </h2>

          <div className="mt-10 grid gap-x-10 gap-y-2 md:grid-cols-2">
            <h3 className="hidden text-base font-semibold text-neutral-500 md:block">
              Without us
            </h3>
            <h3 className="hidden text-base font-semibold text-orange-500 md:block">
              With us
            </h3>

            {comparison.map((row) => (
              <div
                key={row.withUs}
                className="grid gap-2 border-t border-neutral-800 py-5 md:col-span-2 md:grid-cols-2 md:gap-10"
              >
                <p className="text-base text-neutral-500">
                  <span className="font-semibold md:hidden">Without us: </span>
                  {row.without}
                </p>
                <p className="text-base text-white">
                  <span className="font-semibold text-orange-500 md:hidden">
                    With us:{" "}
                  </span>
                  {row.withUs}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section>
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="max-w-xl text-2xl font-bold tracking-tight sm:text-3xl">
            Judge the data for yourself
          </h2>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/signup"
              className="rounded-md bg-orange-500 px-6 py-3 text-center text-base font-semibold text-black transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              Get started
            </Link>
            <Link
              href="/contact"
              className="rounded-md border border-neutral-700 px-6 py-3 text-center text-base font-semibold text-white transition-colors hover:border-orange-500 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              Request sample data
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
