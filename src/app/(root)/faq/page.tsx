import Link from "next/link";

// Placeholder answers. Replace with your real details before launch.
const faqs = [
  {
    q: "What is in the directory?",
    a: "Company records for businesses you can sell to or partner with, including name, industry, location, size and contact details where available.",
  },
  {
    q: "What does access in bulk mean?",
    a: "Instead of looking up companies one at a time, you can filter the directory and download the whole result set in one go, ready to load into your CRM or spreadsheet.",
  },
  {
    q: "Can I see a sample before I sign up?",
    a: "Yes. Use the Request sample data button and tell us which industries or regions you care about. We will send a small set of real records so you can judge the quality yourself.",
  },
  {
    q: "How often is the data updated?",
    a: "Add your update schedule here, for example monthly or quarterly, and how you check that records are still correct.",
  },
  {
    q: "Where does the data come from?",
    a: "Add a short description of your sources here, such as public registries, company websites and verified submissions.",
  },
  {
    q: "What formats can I download?",
    a: "Add the formats you support here, for example CSV and Excel.",
  },
  {
    q: "How much does it cost?",
    a: "Add your plans or pricing approach here. If pricing depends on volume, say so and point people to the contact page.",
  },
  {
    q: "Can I list my own company?",
    a: "Add how companies can be added or corrected, and whether it is free.",
  },
];

export default function Faq() {
  return (
    <main className="w-full bg-black text-white">
      {/* Intro */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Questions, <span className="text-orange-500">answered</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base text-neutral-400 sm:text-lg">
            The basics of how the directory and its data work.
          </p>
        </div>
      </section>

      {/* Questions */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="divide-y divide-neutral-800 border-y border-neutral-800">
            {faqs.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 [&::-webkit-details-marker]:hidden">
                  <span className="transition-colors group-open:text-orange-500">
                    {f.q}
                  </span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-2xl leading-none text-neutral-500 transition-transform group-open:rotate-45 group-open:text-orange-500"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-base text-neutral-400">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Still have questions */}
      <section>
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="max-w-xl text-2xl font-bold tracking-tight sm:text-3xl">
            Did not find your answer?
          </h2>
          <Link
            href="/contact"
            className="rounded-md bg-orange-500 px-6 py-3 text-center text-base font-semibold text-black transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            Contact us
          </Link>
        </div>
      </section>
    </main>
  );
}
