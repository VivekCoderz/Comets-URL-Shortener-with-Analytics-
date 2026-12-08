import ComparePage, { compareMetadata } from "@/components/ComparePage";
import { getCompetitor } from "@/lib/compare";

// /compare/tinyurl: CometURL vs TinyURL. The facts live in lib/compare.js.
const competitor = getCompetitor("tinyurl");

export const metadata = compareMetadata(competitor);

export default function CompareTinyUrlPage() {
  return <ComparePage competitor={competitor} />;
}
