import Link from "next/link";

// Placeholder posts. Replace with your real content or load from a CMS / MDX.
const posts = [
  {
    slug: "find-the-right-b2b-partner",
    title: "How to find the right B2B partner without weeks of searching",
    excerpt:
      "A practical way to narrow a list of thousands of companies down to the few worth contacting.",
    date: "2026-11-24",
    category: "Partnerships",
  },
  {
    slug: "entering-a-new-market",
    title: "Entering a new market: who is already there?",
    excerpt:
      "Use company data to map the players in a region before you commit budget to it.",
    date: "2026-11-10",
    category: "Markets",
  },
  {
    slug: "building-a-prospect-list",
    title: "Building a prospect list from bulk company data",
    excerpt:
      "Filtering, cleaning and exporting company records so your outreach starts from a solid list.",
    date: "2026-10-28",
    category: "Sales",
  },
  {
    slug: "keeping-crm-data-fresh",
    title: "Keeping your CRM data fresh",
    excerpt:
      "Why company records go stale, and a simple routine to keep yours current.",
    date: "2026-10-14",
    category: "Data",
  },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Blog() {
  const [featured, ...rest] = posts;

  return (
    <main className="w-full bg-black text-white">
      {/* Intro */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Ideas for growing through{" "}
            <span className="text-orange-500">other businesses</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base text-neutral-400 sm:text-lg">
            Guides and notes on finding partners, entering markets and getting
            more from company data.
          </p>
        </div>
      </section>

      {/* Featured post */}
      <section className="border-b border-neutral-800">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <Link
            href={`/blog/${featured.slug}`}
            className="group block max-w-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <p className="text-sm text-neutral-500">
              {featured.category} &middot;{" "}
              <time dateTime={featured.date}>{formatDate(featured.date)}</time>
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight transition-colors group-hover:text-orange-500 sm:text-4xl">
              {featured.title}
            </h2>
            <p className="mt-4 text-base text-neutral-400 sm:text-lg">
              {featured.excerpt}
            </p>
            <span className="mt-5 inline-block text-base font-semibold text-orange-500">
              Read the post
            </span>
          </Link>
        </div>
      </section>

      {/* Other posts */}
      <section>
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            More posts
          </h2>
          <ul className="mt-8 divide-y divide-neutral-800 border-y border-neutral-800">
            {rest.map((post) => (
              <li key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group grid gap-2 py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 md:grid-cols-3 md:gap-10"
                >
                  <p className="text-sm text-neutral-500 md:pt-1">
                    {post.category} &middot;{" "}
                    <time dateTime={post.date}>{formatDate(post.date)}</time>
                  </p>
                  <div className="md:col-span-2">
                    <h3 className="text-lg font-semibold transition-colors group-hover:text-orange-500">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-base text-neutral-400">
                      {post.excerpt}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
