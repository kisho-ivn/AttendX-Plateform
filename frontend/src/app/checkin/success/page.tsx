import { Suspense } from "react";
import { CheckinSuccess } from "@/components/checkin/CheckinSuccess";
import { PageLoader } from "@/components/ui";

export default function CheckinSuccessPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CheckinSuccess />
    </Suspense>
  );
}
