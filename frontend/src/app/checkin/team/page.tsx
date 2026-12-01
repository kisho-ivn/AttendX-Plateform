import { Suspense } from "react";
import { TeamCheckin } from "@/components/checkin/TeamCheckin";
import { PageLoader } from "@/components/ui";

export default function TeamCheckinPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TeamCheckin />
    </Suspense>
  );
}
