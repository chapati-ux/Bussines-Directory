import type { ReactNode } from "react";
import NavBar from "../_components/common/NavBar";

export default function WebsiteLayout({ children }: { children: ReactNode }) {
  return (
    <div>
      <NavBar />
      <main>{children}</main>
    </div>
  );
}
