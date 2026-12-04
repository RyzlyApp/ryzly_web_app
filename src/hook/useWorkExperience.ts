"use client";

import { useQuery } from "@tanstack/react-query";
import httpService from "@/helper/services/httpService";
import {
  IPublishedWorkExperience,
  IWorkExperienceStage,
  IWorkExperienceTask,
} from "@/helper/model/workExperience";
import type { CurrentTask, StageItem } from "@/components/workexperience/types";

export interface DerivedExperienceProgress {
  activeStages: IWorkExperienceStage[];
  stages: StageItem[];
  totalStages: number;
  completedStagesCount: number;
  progressPercentage: number;
  currentStage: IWorkExperienceStage | null;
  currentStageDetails: { title: string; description: string } | null;
  currentTask: CurrentTask | null;
  currentTaskId: string | null;
}

const isTaskCompleted = (task: IWorkExperienceTask): boolean =>
  Boolean(task.isCompleted || task.completed || task.status === "completed");

export const deriveExperienceProgress = (
  experience?: IPublishedWorkExperience | null
): DerivedExperienceProgress => {
  const activeStages = Array.isArray(experience?.stages)
    ? experience.stages.filter((stage) => !stage.isDeleted && !stage.deleted)
    : [];

  const stageCompletionFlags = activeStages.map((stage) => {
    const activeTasks = Array.isArray(stage.tasks)
      ? stage.tasks.filter((task) => !task.isDeleted)
      : [];
    return activeTasks.length > 0 && activeTasks.every(isTaskCompleted);
  });

  const completedStagesCount = stageCompletionFlags.filter(Boolean).length;
  const totalStages = activeStages.length;
  const progressPercentage =
    totalStages > 0 ? Math.round((completedStagesCount / totalStages) * 100) : 0;

  const firstIncompleteIndex = stageCompletionFlags.findIndex((done) => !done);
  const currentStageIndex =
    totalStages === 0
      ? -1
      : firstIncompleteIndex >= 0
      ? firstIncompleteIndex
      : totalStages - 1;

  const stages: StageItem[] = activeStages.map((stage, idx) => ({
    id: idx + 1,
    name: `Stage ${idx + 1}: ${stage.title}`,
    status: stageCompletionFlags[idx]
      ? "completed"
      : idx === currentStageIndex
      ? "current"
      : "upcoming",
  }));

  const currentStage =
    currentStageIndex >= 0 ? activeStages[currentStageIndex] : null;

  const currentStageDetails = currentStage
    ? {
        title: currentStage.title,
        description: currentStage.description,
      }
    : null;

  const currentStageTasks = Array.isArray(currentStage?.tasks)
    ? currentStage.tasks.filter((task) => !task.isDeleted)
    : [];
  const activeTask =
    currentStageTasks.find((task) => !isTaskCompleted(task)) ||
    currentStageTasks[0] ||
    null;

  const formatDurationLabel = (weeks?: number) => {
    if (!weeks || weeks <= 0) return undefined;
    return `${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  };

  const currentTask: CurrentTask | null = activeTask
    ? {
        title: activeTask.title || currentStage?.title || "",
        description: activeTask.description || currentStage?.description || "",
        dueText:
          activeTask.dueText ||
          activeTask.dueDate ||
          formatDurationLabel(activeTask.duration || currentStage?.duration),
      }
    : currentStage
    ? {
        title: currentStage.title,
        description: currentStage.description,
        dueText: formatDurationLabel(currentStage.duration),
      }
    : null;

  const currentTaskId = activeTask?._id || activeTask?.id || null;

  return {
    activeStages,
    stages,
    totalStages,
    completedStagesCount,
    progressPercentage,
    currentStage,
    currentStageDetails,
    currentTask,
    currentTaskId,
  };
};

export const formatExperiencePrice = (
  pricing?: IPublishedWorkExperience["pricing"]
): string | undefined => {
  if (!pricing || typeof pricing.price !== "number") return undefined;
  const formatted = pricing.price.toLocaleString();
  const currency = (pricing.currency || "NGN").toUpperCase();
  if (currency === "NGN") return `₦${formatted}`;
  if (currency === "USD") return `$${formatted}`;
  return `${currency} ${formatted}`;
};

export const usePublishedWorkExperience = () => {
  return useQuery({
    queryKey: ["published-work-experience"],
    queryFn: async () => {
      const response = await httpService.get<
        IPublishedWorkExperience[] | { data: IPublishedWorkExperience[] }
      >("/work-experience/published");

      if (Array.isArray(response.data)) {
        return response.data;
      }
      if (response.data && Array.isArray((response.data as { data: IPublishedWorkExperience[] }).data)) {
        return (response.data as { data: IPublishedWorkExperience[] }).data;
      }
      return [];
    },
  });
};

export const useSingleWorkExperience = (id?: string) => {
  return useQuery({
    queryKey: ["single-work-experience", id],
    queryFn: async () => {
      if (!id) return null;
      const response = await httpService.get<
        IPublishedWorkExperience | { data: IPublishedWorkExperience }
      >(`/work-experience/admin/experiences/${id}`);

      if (response.data && typeof response.data === "object" && "data" in response.data) {
        return (response.data as { data: IPublishedWorkExperience }).data;
      }
      return response.data as IPublishedWorkExperience;
    },
    enabled: Boolean(id),
  });
};

type StagesResponse =
  | IWorkExperienceStage[]
  | { data?: IWorkExperienceStage[] | { stages?: IWorkExperienceStage[] }; stages?: IWorkExperienceStage[] };

export const useWorkExperienceStages = (workExperienceId?: string) => {
  return useQuery({
    queryKey: ["work-experience-stages", workExperienceId],
    queryFn: async (): Promise<IWorkExperienceStage[]> => {
      if (!workExperienceId) return [];
      const response = await httpService.get<StagesResponse>(
        `/work-experience/admin/experiences/${workExperienceId}`
      );

      const payload = response.data;
      let rawStages: IWorkExperienceStage[] = [];

      if (Array.isArray(payload)) {
        rawStages = payload;
      } else if (payload && typeof payload === "object") {
        if (Array.isArray(payload.data)) {
          rawStages = payload.data;
        } else if (Array.isArray(payload.stages)) {
          rawStages = payload.stages;
        } else if (
          payload.data &&
          typeof payload.data === "object" &&
          Array.isArray(payload.data.stages)
        ) {
          rawStages = payload.data.stages;
        }
      }

      return rawStages.filter((stage) => !stage.isDeleted && !stage.deleted);
    },
    enabled: Boolean(workExperienceId),
  });
};

export const fetchSignedUrl = async (key?: string): Promise<string | null> => {
  if (!key) return null;
  if (/^https?:\/\//i.test(key)) return key;

  try {
    const cleanKey = key.replace(/^\/+/, "");
    const { data } = await httpService.get(`/upload/signed-url/${encodeURIComponent(cleanKey)}`);
    return data
  } catch {
    return null;
  }
};

export const useSignedUrl = (key?: string) => {
  return useQuery({
    queryKey: ["signed-url", key],
    queryFn: () => fetchSignedUrl(key),
    enabled: Boolean(key),
    staleTime: 1000 * 60 * 15,
  });
};

export default function useWorkExperience(singleId?: string) {
  const publishedQuery = usePublishedWorkExperience();
  const singleQuery = useSingleWorkExperience(singleId);

  return {
    publishedExperiences: publishedQuery.data ?? [],
    singleExperience: singleQuery.data ?? null,
    isLoading: publishedQuery.isLoading || singleQuery.isLoading,
    isError: publishedQuery.isError || singleQuery.isError,
    error: publishedQuery.error || singleQuery.error,
    refetchPublished: publishedQuery.refetch,
    refetchSingle: singleQuery.refetch,
  };
}
