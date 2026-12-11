import Link from "next/link";

export default function Hero() {
  return (
    <section className="w-full border-b border-neutral-800 bg-black">
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6 lg:px-8">
        <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
          Grow your <span className="text-orange-500">business</span>
        </h1>

        <p className="mt-5 max-w-xl text-base text-neutral-400 sm:text-lg">
          Access company data in bulk to open doors to new partners, markets and
          opportunities.
        </p>

        <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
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
  );
}
