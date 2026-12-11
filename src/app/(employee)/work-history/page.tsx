"use client";

import ActivityHistory from "../_components/ActivityHistory";

export default function workHistory() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <ActivityHistory
        imports={[
          {
            id: "i1",
            batchName: "Invoice import #204",
            fileName: "invoices-nov.csv",
            dataSource: "Invoices",
            submittedAt: "2026-12-08T09:30:00Z",
            rows: 500,
            accepted: 472,
            rejected: 28,
            status: "completed_with_errors",
          },
          {
            id: "i2",
            batchName: "Employee update",
            dataSource: "Employees",
            submittedAt: "2026-12-09T11:05:00Z",
            rows: 120,
            accepted: 120,
            rejected: 0,
            status: "completed",
          },
        ]}
        corrections={[
          {
            id: "c1",
            batchName: "Invoice import #204",
            row: 9,
            field: "Due date",
            from: "5.3.2026",
            to: "05/03/2026",
            method: "standardized",
            correctedBy: "priya@corp.com",
            at: "2026-12-08T10:12:00Z",
          },
        ]}
        reviews={[
          {
            id: "r1",
            recordLabel: "Asha Rao (E-104)",
            decision: "accepted",
            reviewer: "Meera",
            at: "2026-12-09T14:20:00Z",
            note: "Details match HR records.",
          },
          {
            id: "r2",
            recordLabel: "Ravi Shah (E-210)",
            decision: "escalated",
            reviewer: "Meera",
            at: "2026-12-09T15:02:00Z",
            note: "Two possible matches, needs the data steward.",
          },
        ]}
        activity={[
          {
            id: "a1",
            at: "2026-12-01T08:00:00Z",
            title: "Target assigned: Import November invoices",
            actor: "Meera",
          },
        ]}
        onOpenImport={(id) => console.log("open import", id)}
      />
    </div>
  );
}
// export default function workHistory(){
//     return(
//         <div>
//             <ActivityHistory/>
//         </div>
//     )
// }
