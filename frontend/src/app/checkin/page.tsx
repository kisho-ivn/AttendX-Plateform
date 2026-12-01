import { Suspense } from "react";
import { CheckinStart } from "@/components/checkin/CheckinStart";
import { PageLoader } from "@/components/ui";

export default function CheckinPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CheckinStart />
    </Suspense>
  );
}
