import ComparePage, { compareMetadata } from "@/components/ComparePage";
import { getCompetitor } from "@/lib/compare";

// /compare/bitly: CometURL vs Bitly. The facts live in lib/compare.js.
const competitor = getCompetitor("bitly");

export const metadata = compareMetadata(competitor);

export default function CompareBitlyPage() {
  return <ComparePage competitor={competitor} />;
}
