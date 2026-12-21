"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { WorkExperienceStandups } from "@/components/workexperience";

export default function StandupsPage() {
  const params = useParams();
  const workexperienceId = params?.workexperienceId as string;

  return (
    <Suspense fallback={null}>
      <WorkExperienceStandups workexperienceId={workexperienceId} />
    </Suspense>
  );
}
