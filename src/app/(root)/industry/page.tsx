import Link from "next/link";

// Placeholder industries. Replace with the sectors your directory really covers.
const industries = [
  {
    name: "Manufacturing",
    text: "Find producers, component suppliers and contract manufacturers.",
  },
  {
    name: "Wholesale and distribution",
    text: "Reach distributors and wholesalers that can carry your products.",
  },
  {
    name: "Construction",
    text: "Connect with contractors, material suppliers and equipment providers.",
  },
  {
    name: "Logistics and transport",
    text: "Compare freight, warehousing and delivery companies by region.",
  },
  {
    name: "Technology and software",
    text: "Locate software vendors, IT service firms and hardware resellers.",
  },
  {
    name: "Healthcare",
    text: "Identify medical suppliers, clinics and health service providers.",
  },
  {
    name: "Retail and e-commerce",
    text: "Find retailers, online sellers and the brands that supply them.",
  },
  {
    name: "Food and agriculture",
    text: "Source growers, processors and food distributors.",
  },
  {
    name: "Professional services",
    text: "Reach consultancies, agencies and legal, finance and accounting firms.",
  },
  {
    name: "Energy and utilities",
    text: "Look up energy producers, installers and related service companies.",
  },
];

export default function Industries() {
  return (
    <main className="w-full bg-black text-white">
      {/* Intro */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Company data across{" "}
            <span className="text-orange-500">the industries you sell to</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base text-neutral-400 sm:text-lg">
            Whatever sector you work in, find the businesses that could become
            your next customer, supplier or partner.
          </p>
        </div>
      </section>

      {/* Industries */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Industries we cover
          </h2>
          <ul className="mt-10 grid border-l border-t border-neutral-800 sm:grid-cols-2 lg:grid-cols-3">
            {industries.map((i) => (
              <li
                key={i.name}
                className="border-b border-r border-neutral-800 p-6"
              >
                <h3 className="text-lg font-semibold">{i.name}</h3>
                <p className="mt-2 text-sm text-neutral-400 sm:text-base">
                  {i.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Call to action */}
      <section>
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="max-w-xl text-2xl font-bold tracking-tight sm:text-3xl">
            Do not see your industry?
          </h2>
          <p className="max-w-xl text-base text-neutral-400">
            Tell us who you are trying to reach and we will send a sample of the
            data.
          </p>
          <Link
            href="/contact"
            className="rounded-md bg-orange-500 px-6 py-3 text-center text-base font-semibold text-black transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            Request sample data
          </Link>
        </div>
      </section>
    </main>
  );
}
