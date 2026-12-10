import ValidationResults from "../_components/ValidationResults";
const result: ValidationrResult = {
  totalRows: 120,
  issues: [
    {
      id: "1",
      row: 4,
      field: "Email",
      type: "missing_required",
      message: "Add an email address.",
    },
    {
      id: "2",
      row: 9,
      field: "Due date",
      type: "invalid_format",
      value: "31-13-2026",
      message: "Not a real date.",
      expected: "DD/MM/YYYY",
    },
    {
      id: "3",
      row: 12,
      field: "GST number",
      type: "invalid_format",
      value: "27ABC",
      message: "GSTIN is too short.",
      expected: "15 characters",
    },
  ],
};
export default function Validationresults(){
    return (
      <div className="h-screen w-full bg-green-500">
        <ValidationResults result={result} />
      </div>
    );
}