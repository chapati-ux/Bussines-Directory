"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";

// Growth ladder, left to right. Each node is bigger and higher than the last.
const nodes = [
  { label: "Network", x: 100, y: 215, r: 10 },
  { label: "Circle", x: 300, y: 170, r: 16 },
  { label: "Business", x: 500, y: 125, r: 24 },
  { label: "Revenue", x: 700, y: 85, r: 34 },
];

// Small satellite dots that make each node feel like part of a network
const satellites = [
  { px: 100, py: 215, x: 55, y: 185, r: 5 },
  { px: 100, py: 215, x: 150, y: 240, r: 4 },
  { px: 300, py: 170, x: 260, y: 135, r: 5 },
  { px: 300, py: 170, x: 345, y: 205, r: 4 },
  { px: 500, py: 125, x: 460, y: 90, r: 4 },
  { px: 500, py: 125, x: 550, y: 170, r: 5 },
  { px: 700, py: 85, x: 640, y: 150, r: 4 },
  { px: 700, py: 85, x: 765, y: 140, r: 5 },
];

const RIPPLE_OPACITY = [0.35, 0.18];

// Words that rotate after "Grow your"
const words = ["business", "revenue", "network", "circle"];

export default function Hero() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();

    // Full intro sequence
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const title = q('[data-hero="title"]');
      const text = q('[data-hero="text"]');
      const cta = q('[data-hero="cta"]');
      const pathA = q('[data-hero="path-a"]') as SVGGeometryElement[];
      const pathB = q('[data-hero="path-b"]') as SVGGeometryElement[];
      const satLines = q('[data-hero="sat-line"]') as SVGGeometryElement[];
      const satDots = q('[data-hero="sat-dot"]');
      const nodeEls = q('[data-hero="node"]');
      const labels = q('[data-hero="label"]');
      const ripples = q('[data-hero="ripple"]');
      const wordEls = q('[data-hero="word"]');

      // Prepare the lines so they can be "drawn" in
      [...pathA, ...pathB, ...satLines].forEach((el) => {
        const len = el.getTotalLength();
        gsap.set(el, {
          strokeDasharray: len,
          strokeDashoffset: len,
          opacity: 1,
        });
      });
      gsap.set([...nodeEls, ...satDots, ...ripples], {
        transformOrigin: "50% 50%",
      });

      // Gentle ripple pulse that starts once the intro has finished
      const pulse = gsap.to(ripples, {
        scale: 1.1,
        duration: 1.8,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        stagger: 0.3,
        paused: true,
      });

      // Rotating headline word: the current word slides up and out while the
      // next one slides up from below. Starts once the intro has finished.
      const HOLD = 1.8;
      const DUR = 0.6;

      gsap.set(wordEls, { yPercent: 100, autoAlpha: 0 });
      gsap.set(wordEls[0], { yPercent: 0, autoAlpha: 1 });

      const rotator = gsap.timeline({
        repeat: -1,
        paused: true,
        defaults: { ease: "power3.inOut", duration: DUR },
      });

      wordEls.forEach((current, i) => {
        const next = wordEls[(i + 1) % wordEls.length];
        rotator
          // reset the incoming word below the mask every cycle
          .set(next, { yPercent: 100, autoAlpha: 1 }, `+=${HOLD}`)
          // slide the current word out and the next one in, together
          .to(current, { yPercent: -100 }, "<")
          .to(next, { yPercent: 0 }, "<")
          // park the outgoing word so it's hidden until its next turn
          .set(current, { autoAlpha: 0 }, ">");
      });

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      // 1. Text rises in
      tl.fromTo(
        title,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8 },
      )
        .fromTo(
          text,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7 },
          "-=0.5",
        )
        .fromTo(
          cta,
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, stagger: 0.1 },
          "-=0.45",
        )
        .addLabel("graphic", "-=0.2");

      // 2. The growth path draws, and each node pops as the line reaches it
      tl.to(
        pathA,
        { strokeDashoffset: 0, duration: 1, ease: "none" },
        "graphic",
      );
      const times = [0, 0.5, 1, 1.5];
      nodeEls.forEach((node, i) => {
        tl.fromTo(
          node,
          { scale: 0, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(2)" },
          `graphic+=${times[i]}`,
        );
        tl.fromTo(
          labels[i],
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.5 },
          `graphic+=${times[i]}`,
        );
      });
      tl.to(
        pathB,
        { strokeDashoffset: 0, duration: 0.5, ease: "none" },
        "graphic+=1",
      );

      // 3. Network fills in around the nodes
      tl.to(
        satLines,
        {
          strokeDashoffset: 0,
          duration: 0.5,
          stagger: 0.06,
          ease: "power2.out",
        },
        "graphic+=1.1",
      );
      tl.fromTo(
        satDots,
        { scale: 0, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.4,
          stagger: 0.06,
          ease: "back.out(2)",
        },
        "graphic+=1.5",
      );

      // 4. Ripples spread out from the final node, then keep pulsing softly
      tl.fromTo(
        ripples,
        { scale: 0.6, opacity: 0 },
        {
          scale: 1,
          opacity: (i: number) => RIPPLE_OPACITY[i],
          duration: 0.9,
          stagger: 0.15,
          ease: "power2.out",
        },
        "graphic+=1.5",
      );
      tl.call(() => {
        pulse.play();
        rotator.play();
      });
    });

    // Reduced motion: show everything in its final state, no animation
    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(q('[data-hero]:not([data-hero="ripple"])'), { opacity: 1 });
      gsap.set(q('[data-hero="ripple"]'), {
        opacity: (i: number) => RIPPLE_OPACITY[i],
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      className="w-full border-b border-neutral-800 bg-black"
    >
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6 lg:px-8">
        <h1
          data-hero="title"
          className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white opacity-0 sm:text-5xl lg:text-6xl"
        >
          <span className="sr-only">
            Grow your business, revenue, network and circle
          </span>
          <span aria-hidden="true" className="block">
            Grow your
          </span>
          <span
            aria-hidden="true"
            className="-my-[0.1em] inline-grid overflow-hidden py-[0.1em] align-bottom text-orange-500"
          >
            {words.map((word, i) => (
              <span
                key={word}
                data-hero="word"
                className={`col-start-1 row-start-1 text-center ${
                  i > 0 ? "invisible" : ""
                }`}
              >
                {word}
              </span>
            ))}
          </span>
        </h1>
        <p
          data-hero="text"
          className="mt-5 max-w-xl text-base text-neutral-400 opacity-0 sm:text-lg"
        >
          Access company data in bulk to open doors to new partners, markets and
          opportunities.
        </p>

        <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/signup"
            data-hero="cta"
            className="rounded-md bg-orange-500 px-6 py-3 text-center text-base font-semibold text-black opacity-0 transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            Get started
          </Link>
          <Link
            href="/contact"
            data-hero="cta"
            className="rounded-md border border-neutral-700 px-6 py-3 text-center text-base font-semibold text-white opacity-0 transition-colors hover:border-orange-500 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            Request sample data
          </Link>
        </div>

        {/* Growth network */}
        <div className="mt-14 w-full max-w-3xl">
          <svg
            viewBox="0 0 800 260"
            fill="none"
            aria-hidden="true"
            className="h-auto w-full"
          >
            {/* satellite links */}
            {satellites.map((s, i) => (
              <line
                key={`l${i}`}
                data-hero="sat-line"
                x1={s.px}
                y1={s.py}
                x2={s.x}
                y2={s.y}
                strokeWidth="1.5"
                className="stroke-neutral-700 opacity-0"
              />
            ))}

            {/* main path */}
            <path
              data-hero="path-a"
              d="M100 215 L300 170 L500 125"
              strokeWidth="2"
              className="stroke-neutral-600 opacity-0"
            />
            <path
              data-hero="path-b"
              d="M500 125 L700 85"
              strokeWidth="2"
              className="stroke-orange-500 opacity-0"
            />

            {/* ripples around the final node */}
            <circle
              data-hero="ripple"
              cx="700"
              cy="85"
              r="54"
              strokeWidth="1.5"
              className="stroke-orange-500 opacity-0"
            />
            <circle
              data-hero="ripple"
              cx="700"
              cy="85"
              r="72"
              strokeWidth="1.5"
              className="stroke-orange-500 opacity-0"
            />

            {/* satellites */}
            {satellites.map((s, i) => (
              <circle
                key={`s${i}`}
                data-hero="sat-dot"
                cx={s.x}
                cy={s.y}
                r={s.r}
                className="fill-neutral-600 opacity-0"
              />
            ))}

            {/* nodes */}
            {nodes.map((n, i) =>
              i === nodes.length - 1 ? (
                <circle
                  key={n.label}
                  data-hero="node"
                  cx={n.x}
                  cy={n.y}
                  r={n.r}
                  className="fill-orange-500 opacity-0"
                />
              ) : (
                <circle
                  key={n.label}
                  data-hero="node"
                  cx={n.x}
                  cy={n.y}
                  r={n.r}
                  strokeWidth="2"
                  className="fill-neutral-900 stroke-neutral-400 opacity-0"
                />
              ),
            )}
          </svg>

          <ul className="mt-2 grid grid-cols-4 text-center text-sm font-semibold sm:text-base">
            {nodes.map((n, i) => (
              <li
                key={n.label}
                data-hero="label"
                className={`opacity-0 ${
                  i === nodes.length - 1 ? "text-orange-500" : "text-white"
                }`}
              >
                {n.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
