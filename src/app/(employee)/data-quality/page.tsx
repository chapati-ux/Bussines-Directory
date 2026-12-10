import QualityScorecard, { QualityData } from "../_components/QualityScorecard";

const current: QualityData = {
  totalRecords: 1240,
  requiredFields: { expected: 6200, filled: 5890 },
  validFields: { checked: 9920, valid: 9410 },
  duplicates: { flagged: 52 },
  review: { reviewed: 420, accepted: 361 },
};

const lastMonth: QualityData = {
  totalRecords: 800,
  requiredFields: { expected: 4000, filled: 3860 },
  validFields: { checked: 6400, valid: 6180 },
  duplicates: { flagged: 18 },
  review: { reviewed: 300, accepted: 281 },
};

export default function DataQuality() {
  return (
    <div className="h-screen w-full bg-black p-4">
      <QualityScorecard
        data={current}
        previous={lastMonth}
        label="November imports"
      />
    </div>
  );
}

// export default function DataQuality() {
//   return <div className="h-screen w-full "></div>;
// }
