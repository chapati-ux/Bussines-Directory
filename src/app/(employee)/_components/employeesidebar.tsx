"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FiHome,
  FiGrid,
  FiDatabase,
  FiCheckSquare,
  FiMenu,
  FiX,
} from "react-icons/fi";

const BRAND = "Employee Portal"; // swap for your app name

const groups = [
  {
    label: null,
    items: [
      { href: "/", label: "Home", icon: FiHome },
      { href: "/employeedashboard", label: "Dashboard", icon: FiGrid },
      { href: "/workspace", label: "Workspace", icon: FiDatabase },
      {
        href: "/validation-results",
        label: "Validation results",
        icon: FiCheckSquare,
      },
      { href: "/data-cleaning", label: "Data Cleaning", icon: FiDatabase },
      {
        href: "/duplicate-review",
        label: "Duplicate Review",
        icon: FiDatabase,
      },
      {
        href: "/data-quality",
        label: "Data Quality",
        icon: FiDatabase,
      },
      {
        href: "/tasksAndTargets",
        label: "Tasks And Targets",
        icon: FiDatabase,
      },
      {
        href: "/workReport",
        label: "work Report",
        icon: FiDatabase,
      },
      {
        href: "/work-history",
        label: "Work History",
        icon: FiDatabase,
      },
    ],
  },
];

function SidebarContent({ pathname }: { pathname: string }) {
  // Match the exact route or its children, so "/data" doesn't also match "/database"
  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex h-full flex-col">
      <Link
        href="/"
        className="flex h-16 shrink-0 items-center gap-2 border-b border-neutral-800 px-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-sm font-bold text-black"
        >
          {BRAND[0]}
        </span>
        <span className="text-lg font-bold tracking-tight text-white">
          {BRAND}
        </span>
      </Link>

      <nav aria-label="Employee sidebar" className="flex-1 overflow-y-auto p-3">
        {groups.map((group, gi) => (
          <div
            key={gi}
            className={gi > 0 ? "mt-5 border-t border-neutral-800 pt-4" : ""}
          >
            {group.label && (
              <p className="mb-2 px-3 text-xs font-medium text-neutral-500">
                {group.label}
              </p>
            )}
            <ul className="flex flex-col gap-1">
              {group.items.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isActive(href)
                        ? "bg-white text-black"
                        : "text-neutral-300 hover:bg-neutral-900 hover:text-white"
                    }`}
                  >
                    <Icon size={20} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export default function EmployeeSideBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the drawer after navigating
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Escape closes the drawer and the page behind it doesn't scroll while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <>
      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-neutral-800 bg-black px-3 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="employee-mobile-sidebar"
          aria-label="Open menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-neutral-200 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <FiMenu size={22} aria-hidden="true" />
        </button>
        <span className="font-bold text-white">{BRAND}</span>
      </div>

      {/* Mobile overlay */}
      <div
        onClick={() => setOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-black/60 transition-opacity motion-reduce:transition-none lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Mobile drawer */}
      <aside
        id="employee-mobile-sidebar"
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-black transition-[transform,visibility] duration-200 motion-reduce:transition-none lg:hidden ${
          open ? "translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-md text-neutral-200 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <FiX size={22} aria-hidden="true" />
        </button>
        <SidebarContent pathname={pathname} />
      </aside>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-neutral-800 bg-black lg:block">
        <SidebarContent pathname={pathname} />
      </aside>
    </>
  );
}
