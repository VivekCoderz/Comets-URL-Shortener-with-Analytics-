import ComparePage, { compareMetadata } from "@/components/ComparePage";
import { getCompetitor } from "@/lib/compare";

// /compare/rebrandly: CometURL vs Rebrandly. The facts live in lib/compare.js.
const competitor = getCompetitor("rebrandly");

export const metadata = compareMetadata(competitor);

export default function CompareRebrandlyPage() {
  return <ComparePage competitor={competitor} />;
}
