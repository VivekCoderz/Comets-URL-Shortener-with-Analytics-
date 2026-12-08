import ComparePage, { compareMetadata } from "@/components/ComparePage";
import { getCompetitor } from "@/lib/compare";

// /compare/short-io: CometURL vs Short.io. The facts live in lib/compare.js.
const competitor = getCompetitor("short-io");

export const metadata = compareMetadata(competitor);

export default function CompareShortIoPage() {
  return <ComparePage competitor={competitor} />;
}
