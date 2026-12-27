export type StageProgress = "TODO" | "IN_PROGRESS" | "COMPLETED" | "LOCKED";

export type TaskStatus = "PASSED" | "NEEDS_IMPROVEMENT" | "PENDING";

export interface IWorkExperienceTaskResource {
  _id?: string;
  id?: string;
  title?: string;
  name?: string;
  url?: string;
  link?: string;
  key?: string;
  file?: string;
  type?: string;
}

export interface IGradingHistoryEntry {
  _id?: string;
  passed: boolean;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface IWorkExperienceTaskSubmission {
  _id?: string;
  id?: string;
  task?: string | { _id?: string; stage?: string };
  talent?:
    | string
    | { _id?: string; email?: string; firstName?: string; lastName?: string };
  description?: string;
  file?: string;
  link?: string;
  status?: string;
  passed?: boolean;
  gradingHistory?: IGradingHistoryEntry[];
  feedback?: string;
  reviewerComment?: string;
  reviewer?: {
    name?: string;
    firstName?: string;
    lastName?: string;
    role?: string;
    avatarUrl?: string;
    profilePicture?: string;
  };
  strengths?: string[];
  improvements?: string[];
  revisionInstructions?: string[];
  suggestion?: string;
  createdAt?: string;
  updatedAt?: string;
  __v?: number;
}

export interface ITaskSubmissionPayload {
  description: string;
  file: string;
  link: string;
}

export interface IExperienceSubmissionsResponse {
  workExperienceId: string;
  submissions: IWorkExperienceTaskSubmission[];
}

export interface IWorkExperienceTask {
  _id?: string;
  id?: string;
  stage?: string | IWorkExperienceStage;
  title?: string;
  description?: string;
  overview?: string;
  steps?: string[];
  deliverable?: string;
  expectedDeliverable?: string;
  estimatedHours?: string;
  status?: string;
  gradeStatus?: TaskStatus;
  latestSubmission?: IWorkExperienceTaskSubmission | null;
  isCompleted?: boolean;
  completed?: boolean;
  dueDate?: string;
  dueText?: string;
  duration?: number;
  resources?: Array<string | IWorkExperienceTaskResource>;
  submissions?: IWorkExperienceTaskSubmission[];
  isDeleted?: boolean;
  deleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
  __v?: number;
}

export interface IStageTasksResponse {
  stage: IWorkExperienceStage | null;
  tasks: IWorkExperienceTask[];
}

export interface IWorkExperienceStage {
  _id: string;
  isDeleted?: boolean;
  title: string;
  description: string;
  duration: number;
  progress?: StageProgress;
  resources?: unknown[];
  tasks?: IWorkExperienceTask[];
  deleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
  __v?: number;
}

export interface IWorkExperienceIndustry {
  _id: string;
  name: string;
}

export interface IWorkExperienceType {
  _id: string;
  name: string;
}

export interface IWorkExperienceCompany {
  name: string;
  description: string;
  logo: string;
}

export interface IWorkExperienceLevel {
  beginnerEnabled?: boolean;
  beginnerName: string;
  beginnerGains: string;
  advancedEnabled?: boolean;
  advancedName?: string;
  advancedGains?: string;
}

export interface IWorkExperiencePricing {
  price: number;
  currency: string;
  couponCode?: string;
}

export interface IPublishedWorkExperience {
  _id: string;
  isDeleted?: boolean;
  stages: IWorkExperienceStage[];
  status?: string;
  currentStep?: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  __v?: number;
  coverImage?: string;
  description: string;
  industry?: IWorkExperienceIndustry;
  type?: IWorkExperienceType;
  company?: IWorkExperienceCompany;
  level?: IWorkExperienceLevel;
  pricing?: IWorkExperiencePricing;
  whoIsFor?: string;
  whatTalents?: string;
  careers?: string[] | string;
  skills?: string[];
}

export interface IWorkExperienceProgressResponse {
  workExperience: IPublishedWorkExperience;
  currentStage: IWorkExperienceStage | null;
  completedStages: IWorkExperienceStage[];
  notStartedStages: IWorkExperienceStage[];
}

export interface IJoinedWorkExperience {
  _id: string;
  isDeleted?: boolean;
  workExperienceId: IPublishedWorkExperience;
  userId: string;
  paymentStatus?: string;
  createdAt?: string;
  updatedAt?: string;
  __v?: number;
}

export interface IStandupVoiceMessage {
  key: string;
  mimeType: string;
  fileName: string;
  size: number;
  url: string;
}

export interface IStandupTalent {
  _id: string;
  firstName: string;
  lastName: string;
  profilePicture?: string;
  role?: string;
}

export interface IStandup {
  _id: string;
  workExperience: string | { _id: string };
  stageId?: string | IWorkExperienceStage | null;
  stage?: string | IWorkExperienceStage | null;
  talent: string | IStandupTalent;
  previousWork: string;
  nextWork: string;
  hasBlockers: boolean;
  blockerVoiceMessage?: IStandupVoiceMessage | null;
  createdAt: string;
  updatedAt: string;
  __v?: number;
}

export interface ITeamStandupMember {
  talent: IStandupTalent;
  latestStandup?: IStandup | null;
  standupCount: number;
}

export interface ITeamStandupsResponse {
  workExperienceId: string;
  members: ITeamStandupMember[];
  standups: IStandup[];
}
