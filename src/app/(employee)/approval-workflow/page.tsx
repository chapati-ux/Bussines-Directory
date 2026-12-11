"use client";
import BatchApproval, { ApprovalBatch } from "../_components/BatchApproval";

const batch: ApprovalBatch = {
  id: "b204",
  name: "Invoice import #204",
  dataSource: "Invoices",
  ownerId: "u1",
  ownerName: "Priya",
  status: "submitted",
  rows: 500,
  passedRows: 472,
  rejectedRows: 28,
  correctionsMade: 31,
  submitterNote: "Vendor re-sent the GST numbers on 8 Dec.",
  checks: [
    {
      id: "c1",
      label: "All required fields mapped",
      passed: true,
      blocking: true,
    },
    {
      id: "c2",
      label: "No unresolved duplicates",
      passed: true,
      blocking: true,
    },
    {
      id: "c3",
      label: "Rejected rows under 5%",
      passed: false,
      detail: "5.6% of rows were rejected.",
    },
  ],
  history: [
    { id: "h1", type: "submitted", actor: "Priya", at: "2026-12-08T09:30:00Z" },
  ],
};

export default function ApprovalWorkflow() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <BatchApproval
        batch={batch}
        currentUser={{ id: "u2", name: "Meera" }}
        permissions={{ review: true }}
        onSubmitBatch={async (p) => {
          const res = await fetch(`/api/batches/${p.batchId}/submit`, {
            method: "POST",
            body: JSON.stringify(p),
          });
          if (!res.ok) throw new Error("Could not submit the batch.");
        }}
        onDecide={async (p) => {
          const res = await fetch(`/api/batches/${p.batchId}/decision`, {
            method: "POST",
            body: JSON.stringify(p),
          });
          if (!res.ok) throw new Error("Could not save your decision.");
        }}
      />
    </div>
  );
}
