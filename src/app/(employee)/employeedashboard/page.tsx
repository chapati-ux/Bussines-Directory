"use client";

import TaskOverview, { TaskOverviewData } from "@/src/app/(employee)/_components/TaskOverview"
const data: TaskOverviewData = {
  assigned: 12,
  pending: 7,
  completed: 18,
  total: 25,
  nextActions: [
    {
      id: "1",
      title: "Update vendor onboarding checklist",
      dueLabel: "Today, 5 PM",
      priority: "high",
    },
    { id: "2", title: "Reconcile November invoices", dueLabel: "Tomorrow" },
  ],
  review: [{ id: "r1", title: "Q4 budget summary", submittedBy: "Asha" }],
  failedBatches: [
    {
      id: "b1",
      name: "Invoice import #204",
      reason: "Missing GST number",
      failedCount: 3,
    },
  ],
};

export default function EmployeeDashboard() {
  return (
    <div className="flex h-screen w-full min-w-0 flex-1 flex-col gap-4 bg-black p-4 sm:p-6">
      <h1 className="text-4xl text-white">Employee dashboard</h1>

      {/* flex-1 + min-h-0 makes the card fill all remaining space */}
      <div className="min-h-0 w-full flex-1">
        <TaskOverview
          data={data}
          onRetryBatch={async (id) => {
            await fetch(`/api/batches/${id}/retry`, { method: "POST" });
          }}
          onOpenAction={(id) => console.log("open action", id)}
          onOpenReview={(id) => console.log("open review", id)}
        />
      </div>
    </div>
  );
}
