import type { ReactNode } from "react";
import SideBaar from "./_components/sidebaar";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <SideBaar />

      <main className="flex-1 min-w-0 bg-gray-100 ">{children}</main>
    </div>
  );
}
