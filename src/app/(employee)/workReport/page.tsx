"use client";
import WorkSubmission from "../_components/WorkSubmission";

export default function workReport() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <WorkSubmission
        submittedBy="priya@corp.com"
        notifyOnBlockers="your team lead"
        targets={[
          { id: "t1", title: "Import November vendor invoices" },
          { id: "t2", title: "Clear validation errors on batch #204" },
        ]}
        onSubmit={async (payload) => {
          const res = await fetch("/api/work-updates", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error("Could not submit your update.");
        }}
      />
    </div>
  );
}
