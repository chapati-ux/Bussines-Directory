 "use client";
import DuplicateReview, {
  DuplicateMatch,
  MatchField,
} from "../_components/DuplicateReview";

const fields: MatchField[] = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "department", label: "Department" },
  { key: "joiningDate", label: "Joining date" },
];

const matches: DuplicateMatch[] = [
  {
    id: "m1",
    score: 96,
    reasons: ["Same email", "Similar name"],
    existing: {
      id: "E-104",
      label: "Existing employee",
      source: "HR database",
      values: {
        name: "Asha Rao",
        email: "asha@corp.com",
        department: "HR",
        joiningDate: "05/03/2026",
      },
    },
    incoming: {
      id: "row-14",
      label: "Imported row",
      source: "Row 14",
      values: {
        name: "Asha R.",
        email: "asha@corp.com",
        department: "",
        joiningDate: "05/03/2026",
      },
    },
  },
  {
    id: "m2",
    score: 78,
    reasons: ["Same name"],
    restricted: true,
    existing: {
      id: "E-210",
      values: {
        name: "Ravi Shah",
        email: "ravi@corp.com",
        department: "Finance",
        joiningDate: "01/02/2025",
      },
    },
    incoming: {
      id: "row-31",
      values: {
        name: "Ravi Shah",
        email: "ravi.shah@corp.com",
        department: "Finance",
        joiningDate: "01/02/2025",
      },
    },
  },
];

export default function DataReaview() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <DuplicateReview
        matches={matches}
        fields={fields}
        titleKey="name"
        escalateTo="the data steward"
        currentUser="priya@corp.com"
        permissions={{
          merge: true,
          keepSeparate: true,
          escalate: true,
          mergeRestricted: false,
        }}
        onDecide={async (payload) => {
          const res = await fetch(
            `/api/duplicates/${payload.matchId}/decision`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            },
          );
          if (!res.ok) throw new Error("Could not save the decision.");
        }}
      />
    </div>
  );
}

// export default function DataReaview() {
//   return <div className="h-screen w-full bg-green-500"></div>;
// }
