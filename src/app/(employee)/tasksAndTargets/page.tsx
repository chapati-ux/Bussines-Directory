"use client";
import AssignedTargets, {
  AssignedTarget,
} from "../_components/AssignedTargets";

const targets: AssignedTarget[] = [
  {
    id: "t1",
    type: "import",
    title: "Import November vendor invoices",
    description:
      "Upload and submit the invoice batches from the finance share.",
    assignedBy: "Meera",
    assignedAt: "2026-12-01",
    dueAt: "2026-12-12",
    goal: 500,
    done: 180,
    unit: "records",
    acknowledged: true,
  },
  {
    id: "t2",
    type: "validation",
    title: "Clear validation errors on batch #204",
    assignedBy: "Meera",
    assignedAt: "2026-12-05",
    dueAt: "2026-12-14",
    goal: 60,
    done: 0,
    unit: "issues",
    acknowledged: false,
  },
  {
    id: "t3",
    type: "cleanup",
    title: "Standardize department names",
    assignedAt: "2026-11-20",
    dueAt: "2026-12-08",
    goal: 120,
    done: 95,
    unit: "rows",
    acknowledged: true,
  },
];

export default function TasksAndTargets() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <AssignedTargets
        targets={targets}
        onAcknowledge={async (id) => {
          await fetch(`/api/targets/${id}/accept`, { method: "POST" });
        }}
        onOpen={(id) => console.log("open target", id)}
      />
    </div>
  );
}
