"use client";

import React, { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { WorkTaskSubmission } from "@/components/workexperience";

function WorkTaskResubmitContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const workexperienceId =
    (params?.workexperienceId as string) || "product-design";
  const workId = (params?.workId as string) || "task-1";
  const submissionId = searchParams?.get("submissionId") || undefined;

  return (
    <WorkTaskSubmission
      workexperienceId={workexperienceId}
      workId={workId}
      submissionId={submissionId}
      isResubmit={true}
    />
  );
}

export default function WorkTaskResubmitPage() {
  return (
    <Suspense fallback={null}>
      <WorkTaskResubmitContent />
    </Suspense>
  );
}
