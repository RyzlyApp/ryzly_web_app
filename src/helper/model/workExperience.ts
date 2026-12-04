export interface IWorkExperienceTask {
  _id?: string;
  id?: string;
  title?: string;
  description?: string;
  status?: string;
  isCompleted?: boolean;
  completed?: boolean;
  dueDate?: string;
  dueText?: string;
  duration?: number;
  isDeleted?: boolean;
}

export interface IWorkExperienceStage {
  _id: string;
  isDeleted?: boolean;
  title: string;
  description: string;
  duration: number;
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
