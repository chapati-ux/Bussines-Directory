import Link from "next/link";

const uses = [
  {
    title: "Find partners",
    text: "Search companies by industry, size and location to find the ones worth a conversation.",
  },
  {
    title: "Enter new markets",
    text: "See who operates in a region before you commit to it, and who you would be up against.",
  },
  {
    title: "Build prospect lists",
    text: "Export company data in bulk instead of copying it one record at a time.",
  },
  {
    title: "Keep your records current",
    text: "Refresh the companies already in your CRM so outreach goes to the right place.",
  },
];

export default function About() {
  return (
    <main className="w-full bg-black text-white">
      {/* Intro */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            A business directory built for{" "}
            <span className="text-orange-500">business to business</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base text-neutral-400 sm:text-lg">
            We collect company data in one place so that finding the right
            business to work with takes minutes, not weeks of searching.
          </p>
        </div>
      </section>

      {/* What we do */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-3 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Why we exist
          </h2>
          <div className="space-y-5 text-base text-neutral-400 sm:text-lg md:col-span-2">
            <p>
              Most growth comes from other businesses: a supplier, a reseller, a
              client, a partner. Finding them usually means scattered searches
              and lists that are out of date by the time you use them.
            </p>
            <p>
              Our directory gives you structured company data you can search,
              filter and download in bulk, so your team spends its time talking
              to companies rather than hunting for them.
            </p>
          </div>
        </div>
      </section>

      {/* What you can do */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            What you can do with it
          </h2>
          <ul className="mt-10 divide-y divide-neutral-800 border-y border-neutral-800">
            {uses.map((u) => (
              <li
                key={u.title}
                className="grid gap-2 py-6 md:grid-cols-3 md:gap-10"
              >
                <h3 className="text-lg font-semibold text-white">{u.title}</h3>
                <p className="text-base text-neutral-400 md:col-span-2">
                  {u.text}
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
            See the data before you decide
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
