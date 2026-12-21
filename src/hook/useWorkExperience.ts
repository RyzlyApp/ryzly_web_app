"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import httpService from "@/helper/services/httpService";
import {
  IPublishedWorkExperience,
  IJoinedWorkExperience,
  IWorkExperienceProgressResponse,
  IWorkExperienceStage,
  IWorkExperienceTask,
  IStageTasksResponse,
  ITaskSubmissionPayload,
  IStandup,
  ITeamStandupsResponse,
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
  hasLockedStages: boolean;
  isEarlyPaymentEligible: boolean;
  isAllCompleted: boolean;
  currentStageLocked: boolean;
}

const isTaskCompleted = (task: IWorkExperienceTask): boolean =>
  Boolean(
    task.gradeStatus === "PASSED" ||
      task.isCompleted ||
      task.completed ||
      task.status === "completed"
  );

const isProgressResponse = (
  input?: IWorkExperienceProgressResponse | IPublishedWorkExperience | null
): input is IWorkExperienceProgressResponse =>
  Boolean(input && typeof input === "object" && "workExperience" in input);

export const deriveExperienceProgress = (
  input?: IWorkExperienceProgressResponse | IPublishedWorkExperience | null
): DerivedExperienceProgress => {
  const isProg = isProgressResponse(input);
  const progressResp: IWorkExperienceProgressResponse | null = isProg
    ? input
    : null;
  const experience: IPublishedWorkExperience | null | undefined = isProg
    ? input.workExperience
    : input;

  const activeStages = Array.isArray(experience?.stages)
    ? experience.stages.filter((stage) => !stage.isDeleted && !stage.deleted)
    : [];

  const hasBackendStageProgress = activeStages.some((stage) =>
    Boolean(stage.progress)
  );

  const stageCompletionFlags = activeStages.map((stage) => {
    if (stage.progress) {
      return stage.progress === "COMPLETED";
    }
    const activeTasks = Array.isArray(stage.tasks)
      ? stage.tasks.filter((task) => !task.isDeleted && !task.deleted)
      : [];
    return activeTasks.length > 0 && activeTasks.every(isTaskCompleted);
  });

  const completedStagesCount = hasBackendStageProgress
    ? stageCompletionFlags.filter(Boolean).length
    : progressResp && Array.isArray(progressResp.completedStages)
    ? progressResp.completedStages.length
    : stageCompletionFlags.filter(Boolean).length;

  const totalStages = activeStages.length;
  const progressPercentage =
    totalStages > 0 ? Math.round((completedStagesCount / totalStages) * 100) : 0;

  const backendCurrentStageId = progressResp?.currentStage?._id || null;
  const backendCurrentStageIndex = backendCurrentStageId
    ? activeStages.findIndex((stage) => stage._id === backendCurrentStageId)
    : -1;

  const firstInProgressIndex = activeStages.findIndex(
    (stage) => stage.progress === "IN_PROGRESS"
  );
  const firstTodoIndex = activeStages.findIndex(
    (stage) => stage.progress === "TODO"
  );
  const firstIncompleteIndex = stageCompletionFlags.findIndex((done) => !done);

  const currentStageIndex =
    totalStages === 0
      ? -1
      : backendCurrentStageIndex >= 0
      ? backendCurrentStageIndex
      : firstInProgressIndex >= 0
      ? firstInProgressIndex
      : firstTodoIndex >= 0
      ? firstTodoIndex
      : firstIncompleteIndex >= 0
      ? firstIncompleteIndex
      : totalStages - 1;

  const stages: StageItem[] = activeStages.map((stage, idx) => {
    let status: StageItem["status"];
    if (stage.progress === "COMPLETED" || (!stage.progress && stageCompletionFlags[idx])) {
      status = "completed";
    } else if (stage.progress === "LOCKED") {
      status = "locked";
    } else if (stage.progress === "IN_PROGRESS" || idx === currentStageIndex) {
      status = "current";
    } else {
      status = "upcoming";
    }

    return {
      id: idx + 1,
      stageId: stage._id,
      name: `Stage ${idx + 1}: ${stage.title}`,
      status,
      progress: stage.progress,
    };
  });

  const currentStage =
    currentStageIndex >= 0
      ? activeStages[currentStageIndex]
      : progressResp?.currentStage || null;

  const currentStageDetails = currentStage
    ? {
        title: currentStage.title,
        description: currentStage.description,
      }
    : null;

  const currentStageTasks = Array.isArray(currentStage?.tasks)
    ? currentStage.tasks.filter((task) => !task.isDeleted && !task.deleted)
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
  const hasLockedStages = activeStages.some(
    (stage) => stage.progress === "LOCKED"
  );
  const firstStage = activeStages[0] || null;
  const isEarlyPaymentEligible = Boolean(
    hasLockedStages && firstStage && firstStage.progress !== "COMPLETED"
  );
  const isAllCompleted =
    totalStages > 0 && completedStagesCount >= totalStages;
  const currentStageLocked = currentStage?.progress === "LOCKED";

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
    hasLockedStages,
    isEarlyPaymentEligible,
    isAllCompleted,
    currentStageLocked,
  };
};

export const formatCurrencyAmount = (
  amount: number,
  currency?: string
): string => {
  const formatted = Math.round(amount).toLocaleString();
  const normalizedCurrency = (currency || "NGN").toUpperCase();
  if (normalizedCurrency === "NGN") return `₦${formatted}`;
  if (normalizedCurrency === "USD") return `$${formatted}`;
  return `${normalizedCurrency} ${formatted}`;
};

export const formatExperiencePrice = (
  pricing?: IPublishedWorkExperience["pricing"]
): string | undefined => {
  if (!pricing || typeof pricing.price !== "number") return undefined;
  return formatCurrencyAmount(pricing.price, pricing.currency);
};

export const formatDiscountedExperiencePrice = (
  pricing?: IPublishedWorkExperience["pricing"],
  discountPercent = 10
): string | undefined => {
  if (!pricing || typeof pricing.price !== "number") return undefined;
  const discounted = Math.max(
    0,
    Math.round(pricing.price * (1 - discountPercent / 100))
  );
  return formatCurrencyAmount(discounted, pricing.currency);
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

export const useJoinedWorkExperiences = () => {
  return useQuery({
    queryKey: ["joined-work-experience"],
    queryFn: async (): Promise<IJoinedWorkExperience[]> => {
      const response = await httpService.get<
        IJoinedWorkExperience[] | { data?: IJoinedWorkExperience[] }
      >("/work-experience/joined");

      const payload = response.data;
      let list: IJoinedWorkExperience[] = [];
      if (Array.isArray(payload)) {
        list = payload;
      } else if (
        payload &&
        typeof payload === "object" &&
        Array.isArray(payload.data)
      ) {
        list = payload.data;
      }

      return list.filter(
        (item) =>
          !item.isDeleted &&
          Boolean(item.workExperienceId) &&
          typeof item.workExperienceId === "object" &&
          !item.workExperienceId.isDeleted
      );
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

const sanitizeStage = (stage: IWorkExperienceStage): IWorkExperienceStage => ({
  ...stage,
  tasks: Array.isArray(stage.tasks)
    ? stage.tasks.filter((task) => !task.isDeleted && !task.deleted)
    : [],
});

const sanitizeStages = (stages?: IWorkExperienceStage[]): IWorkExperienceStage[] =>
  Array.isArray(stages)
    ? stages
        .filter((stage) => !stage.isDeleted && !stage.deleted)
        .map(sanitizeStage)
    : [];

export const useWorkExperienceProgress = (workExperienceId?: string) => {
  return useQuery({
    queryKey: ["work-experience-progress", workExperienceId],
    queryFn: async (): Promise<IWorkExperienceProgressResponse | null> => {
      if (!workExperienceId) return null;

      const response = await httpService.get<
        IWorkExperienceProgressResponse | { data?: IWorkExperienceProgressResponse }
      >(`/work-experience/${workExperienceId}/progress`);

      const payload = response.data;
      const resolved =
        payload &&
        typeof payload === "object" &&
        "data" in payload &&
        payload.data &&
        typeof payload.data === "object"
          ? payload.data
          : (payload as IWorkExperienceProgressResponse);

      if (!resolved || !resolved.workExperience) {
        return null;
      }

      const sanitizedExperience: IPublishedWorkExperience = {
        ...resolved.workExperience,
        stages: sanitizeStages(resolved.workExperience.stages),
      };

      const sanitizedCurrentStage =
        resolved.currentStage &&
        !resolved.currentStage.isDeleted &&
        !resolved.currentStage.deleted
          ? sanitizeStage(resolved.currentStage)
          : null;

      return {
        workExperience: sanitizedExperience,
        currentStage: sanitizedCurrentStage,
        completedStages: sanitizeStages(resolved.completedStages),
        notStartedStages: sanitizeStages(resolved.notStartedStages),
      };
    },
    enabled: Boolean(workExperienceId),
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

type StageTasksApiResponse =
  | IStageTasksResponse
  | { data?: IStageTasksResponse | IWorkExperienceTask[] }
  | IWorkExperienceTask[];

export const useStageTasks = (stageId?: string | null) => {
  return useQuery({
    queryKey: ["stage-tasks", stageId],
    queryFn: async (): Promise<IStageTasksResponse> => {
      if (!stageId) {
        return { stage: null, tasks: [] };
      }

      const response = await httpService.get<StageTasksApiResponse>(
        `/work-experience/admin/stages/${stageId}/tasks`
      );

      const payload = response.data;
      let resolvedStage: IWorkExperienceStage | null = null;
      let rawTasks: IWorkExperienceTask[] = [];

      if (Array.isArray(payload)) {
        rawTasks = payload;
      } else if (payload && typeof payload === "object") {
        const inner =
          "data" in payload && payload.data !== undefined
            ? payload.data
            : payload;

        if (Array.isArray(inner)) {
          rawTasks = inner;
        } else if (inner && typeof inner === "object") {
          const typedInner = inner as IStageTasksResponse;
          resolvedStage = typedInner.stage ?? null;
          rawTasks = Array.isArray(typedInner.tasks) ? typedInner.tasks : [];
        }
      }

      return {
        stage: resolvedStage,
        tasks: rawTasks.filter((task) => !task.isDeleted && !task.deleted),
      };
    },
    enabled: Boolean(stageId),
  });
};

const getStandupWorkExpId = (standup: IStandup): string => {
  if (typeof standup.workExperience === "string") return standup.workExperience;
  return standup.workExperience?._id || "";
};

export const getStandupStageId = (standup?: IStandup | null): string => {
  if (!standup) return "";
  if (typeof standup.stageId === "string") return standup.stageId;
  if (standup.stageId && typeof standup.stageId === "object") {
    return standup.stageId._id || "";
  }
  if (typeof standup.stage === "string") return standup.stage;
  if (standup.stage && typeof standup.stage === "object") {
    return standup.stage._id || "";
  }
  return "";
};

export const getStandupStageTitle = (
  standup?: IStandup | null,
  stages?: IWorkExperienceStage[]
): string | null => {
  if (!standup) return null;
  if (
    standup.stageId &&
    typeof standup.stageId === "object" &&
    standup.stageId.title
  ) {
    return standup.stageId.title;
  }
  if (
    standup.stage &&
    typeof standup.stage === "object" &&
    standup.stage.title
  ) {
    return standup.stage.title;
  }
  const stageId = getStandupStageId(standup);
  if (!stageId || !stages?.length) return null;
  return stages.find((stage) => stage._id === stageId)?.title || null;
};

const sortStandupsNewestFirst = (list: IStandup[]): IStandup[] =>
  [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

export const useMyStandups = (workExperienceId?: string) => {
  return useQuery({
    queryKey: ["my-standups", workExperienceId],
    queryFn: async (): Promise<IStandup[]> => {
      const response = await httpService.get<
        IStandup[] | { data?: IStandup[] }
      >("/standups/me");

      const payload = response.data;
      let rawList: IStandup[] = [];
      if (Array.isArray(payload)) {
        rawList = payload;
      } else if (payload && typeof payload === "object" && Array.isArray(payload.data)) {
        rawList = payload.data;
      }

      const filtered = workExperienceId
        ? rawList.filter((item) => getStandupWorkExpId(item) === workExperienceId)
        : rawList;

      return sortStandupsNewestFirst(filtered);
    },
  });
};

export const useTeamStandups = (workExperienceId?: string) => {
  return useQuery({
    queryKey: ["team-standups", workExperienceId],
    queryFn: async (): Promise<ITeamStandupsResponse> => {
      if (!workExperienceId) {
        return { workExperienceId: "", members: [], standups: [] };
      }

      const response = await httpService.get<
        ITeamStandupsResponse | { data?: ITeamStandupsResponse }
      >(`/standups/work-experiences/${workExperienceId}`);

      const payload = response.data;
      const resolved =
        payload &&
        typeof payload === "object" &&
        "data" in payload &&
        payload.data &&
        typeof payload.data === "object"
          ? payload.data
          : (payload as ITeamStandupsResponse);

      return {
        workExperienceId: resolved?.workExperienceId || workExperienceId,
        members: Array.isArray(resolved?.members) ? resolved.members : [],
        standups: Array.isArray(resolved?.standups)
          ? sortStandupsNewestFirst(resolved.standups)
          : [],
      };
    },
    enabled: Boolean(workExperienceId),
  });
};

export const useUpdateStandup = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      formData,
    }: {
      id: string;
      formData: FormData;
    }) => {
      const response = await httpService.patch(`/standups/${id}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-standups"] });
      queryClient.invalidateQueries({ queryKey: ["team-standups"] });
      queryClient.invalidateQueries({ queryKey: ["standups"] });
    },
  });
};

export const useDeleteStandup = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await httpService.delete(`/standups/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-standups"] });
      queryClient.invalidateQueries({ queryKey: ["team-standups"] });
      queryClient.invalidateQueries({ queryKey: ["standups"] });
    },
  });
};

export const fetchSignedUrl = async (key?: string): Promise<string | null> => {
  if (!key) return null;
  if (/^https?:\/\//i.test(key)) return key;

  try {
    const cleanKey = key.replace(/^\/+/, "");
    const { data } = await httpService.get(
      `/upload/signed-url/${encodeURIComponent(cleanKey)}`
    );
    if (typeof data === "string") return data;
    if (data && typeof data === "object") {
      const record = data as {
        url?: string;
        signedUrl?: string;
        data?: string | { url?: string; signedUrl?: string };
      };
      if (typeof record.url === "string") return record.url;
      if (typeof record.signedUrl === "string") return record.signedUrl;
      if (typeof record.data === "string") return record.data;
      if (record.data && typeof record.data === "object") {
        if (typeof record.data.url === "string") return record.data.url;
        if (typeof record.data.signedUrl === "string") return record.data.signedUrl;
      }
    }
    return null;
  } catch {
    return null;
  }
};

export const uploadTaskSubmissionFile = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await httpService.post("/upload/file", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  const payload = response.data;
  if (typeof payload === "string") return payload;
  if (payload && typeof payload === "object") {
    const record = payload as {
      url?: string;
      key?: string;
      file?: string;
      data?: string | { url?: string; key?: string; file?: string };
    };
    if (typeof record.data === "string") return record.data;
    if (record.data && typeof record.data === "object") {
      if (typeof record.data.url === "string" && record.data.url) {
        return record.data.url;
      }
      if (typeof record.data.key === "string" && record.data.key) {
        return record.data.key;
      }
      if (typeof record.data.file === "string" && record.data.file) {
        return record.data.file;
      }
    }
    if (typeof record.url === "string" && record.url) return record.url;
    if (typeof record.key === "string" && record.key) return record.key;
    if (typeof record.file === "string" && record.file) return record.file;
  }
  return "";
};

type SingleTaskApiResponse =
  | IWorkExperienceTask
  | { data?: IWorkExperienceTask | { task?: IWorkExperienceTask }; task?: IWorkExperienceTask };

export const useSingleTask = (taskId?: string | null) => {
  return useQuery({
    queryKey: ["single-task", taskId],
    queryFn: async (): Promise<IWorkExperienceTask | null> => {
      if (!taskId) return null;

      const response = await httpService.get<SingleTaskApiResponse>(
        `/work-experience/admin/tasks/${taskId}`
      );

      const payload = response.data;
      if (!payload || typeof payload !== "object") return null;

      if ("data" in payload && payload.data && typeof payload.data === "object") {
        const inner = payload.data;
        if ("task" in inner && inner.task && typeof inner.task === "object") {
          return inner.task;
        }
        return inner as IWorkExperienceTask;
      }

      if ("task" in payload && payload.task && typeof payload.task === "object") {
        return payload.task;
      }

      return payload as IWorkExperienceTask;
    },
    enabled: Boolean(taskId),
  });
};

export const useSubmitTaskSubmission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      taskId,
      payload,
    }: {
      taskId: string;
      payload: ITaskSubmissionPayload;
    }) => {
      const response = await httpService.post(
        `/work-experience/tasks/${taskId}/submissions`,
        payload
      );
      return response.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["single-task", variables.taskId] });
      queryClient.invalidateQueries({ queryKey: ["stage-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["work-experience-progress"] });
    },
  });
};

export const useResubmitTaskSubmission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: ITaskSubmissionPayload;
    }) => {
      const response = await httpService.patch(
        `/work-experience/submissions/${id}`,
        payload
      );
      return response.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["single-task", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["single-task"] });
      queryClient.invalidateQueries({ queryKey: ["stage-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["work-experience-progress"] });
    },
  });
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
