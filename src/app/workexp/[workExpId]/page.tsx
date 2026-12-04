import React from "react";
import UnauthorisedLayout from "@/components/shared/unauthorisedLayout";
import { WorkExpTrackDetail, getTrackDetail } from "@/components/workexp";

interface TrackExperiencePageProps {
  params: Promise<{ workExpId: string }>;
}

export default async function TrackExperiencePage({
  params,
}: TrackExperiencePageProps) {
  const { workExpId } = await params;
  const track = getTrackDetail(workExpId);

  return (
    <UnauthorisedLayout main={true} footer={true}>
      <WorkExpTrackDetail track={track} workExpId={workExpId} />
    </UnauthorisedLayout>
  );
}
