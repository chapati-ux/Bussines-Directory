import type { ReactNode } from "react";
import EmployeeSidebaar from "./_components/employeesidebar";

export default function EmployeeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <EmployeeSidebaar />
      <main className="flex-1 min-w-0 bg-gray-100 ">{children}</main>
    </div>
  );
}
