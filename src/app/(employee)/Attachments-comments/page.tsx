"use client";
import TaskDiscussion, { TeamMember } from "../_components/TaskDiscussion";

const members: TeamMember[] = [
  {
    id: "u1",
    name: "Priya",
    role: "Data entry",
    canComment: true,
    canAttach: true,
  },
  {
    id: "u2",
    name: "Meera",
    role: "Reviewer",
    canComment: true,
    canAttach: true,
    canManage: true,
  },
  { id: "u3", name: "Ravi", role: "Finance", canComment: false },
];

export default function Attachment_comments() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <TaskDiscussion
        currentUserId="u1"
        task={{
          id: "t1",
          title: "Batch #204: missing GST numbers",
          status: "open",
          description:
            "12 rows have no GST number. The vendor file may be incomplete.",
        }}
        members={members}
        availableMembers={[
          { id: "u4", name: "Asha", role: "Data steward", canComment: true },
        ]}
        attachments={[
          {
            id: "f1",
            name: "invoices-nov.csv",
            size: 482133,
            uploadedBy: "u1",
            uploadedAt: "2026-12-08T09:30:00Z",
          },
        ]}
        messages={[
          {
            id: "m1",
            authorId: "u1",
            at: "2026-12-08T09:45:00Z",
            text: "Rows 4, 9 and 12 have no GST number.",
            attachmentIds: ["f1"],
            mentions: ["u2"],
          },
        ]}
        onUpload={async (file) => {
          const form = new FormData();
          form.append("file", file);
          const res = await fetch("/api/tasks/t1/files", {
            method: "POST",
            body: form,
          });
          if (!res.ok) throw new Error("Upload failed.");
          return res.json(); // must return an Attachment
        }}
        onSendMessage={async (payload) => {
          const res = await fetch("/api/tasks/t1/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error("Could not send your message.");
          return res.json(); // optional: return the saved DiscussionMessage
        }}
        onChangeStatus={async (status) => {
          await fetch("/api/tasks/t1/status", {
            method: "POST",
            body: JSON.stringify({ status }),
          });
        }}
        onAddMember={async (id) => {
          await fetch("/api/tasks/t1/members", {
            method: "POST",
            body: JSON.stringify({ id }),
          });
        }}
      />
    </div>
  );
}
