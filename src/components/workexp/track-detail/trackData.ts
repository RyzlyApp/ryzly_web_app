import { IPublishedWorkExperience, IWorkExperienceStage } from "@/helper/model/workExperience";

export interface WorkExperienceTrackDetail {
  // ─── Direct Server Response Fields ──────────────────────────────────────
  _id: string;
  mongoId: string;
  name: string;
  title: string;
  description: string;
  coverImage?: string;
  heroImage: string;
  status?: string;

  type?: {
    _id: string;
    name: string;
  };

  industry?: {
    _id: string;
    name: string;
  };

  company?: {
    name: string;
    description: string;
    logo: string;
  };

  level?: {
    beginnerEnabled?: boolean;
    beginnerName: string;
    beginnerGains: string;
    advancedEnabled?: boolean;
    advancedName?: string;
    advancedGains?: string;
  };

  pricing?: {
    price: number;
    currency: string;
    couponCode?: string;
  };

  stages: IWorkExperienceStage[];

  whoIsFor?: string;
  whatTalents?: string;
  careers: string[];
  skills: string[];

  // ─── Derived UI Computed Fields ─────────────────────────────────────────
  id: string;
  duration: string;
  durationText: string;
  companiesCount: number;
  companiesCountText: string;
  buttonLabel: string;
}

// Backwards compatibility alias
export type TrackDetailInfo = WorkExperienceTrackDetail;

const normalizeStringList = (value?: string[] | string): string[] => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

// Baseline default track data seeded with the latest backend payload
export const DEFAULT_TRACK_DETAIL: WorkExperienceTrackDetail = {
  _id: "6b116273dfe5756162eec4b8",
  mongoId: "6b116273dfe5756162eec4b8",
  id: "data-analytics",
  name: "Data Analytics",
  title: "Data Analytics Work Experience",
  description:
    "lorem ipsum dolor sit amet consectetur adipiscing elit fuga dolore qui nostrud do quas rerum fugiat magna culpa expedita occaecat aute eu provident quo laboris quibusdam facere voluptatum deserunt eiusmod sunt veniam nisi proident irure consequat amet sunt provident cupidatat tempore cupidatat soluta nisi voluptas omnis ex molestias corrupti dolor",
  coverImage: "uploads/gratisography-moon-robot-800x525.jpg",
  heroImage: "/workexp/practicing_job.jpg",
  status: "published",

  type: {
    _id: "693a7d1904fcb6082cb14b1d",
    name: "Data Analytics",
  },

  industry: {
    _id: "68eacace8e7d39e88c61e7e5",
    name: "Tech",
  },

  company: {
    name: "Ekada",
    description:
      "lorem ipsum dolor sit amet consectetur adipiscing elit fuga dolore qui nostrud do quas rerum fugiat magna culpa expedita occaecat aute eu provident quo laboris quibusdam facere voluptatum deserunt eiusmod sunt veniam nisi proident irure consequat amet sunt provident cupidatat tempore cupidatat soluta nisi voluptas omnis ex molestias corrupti dolor",
    logo: "uploads/images.jpeg",
  },

  level: {
    beginnerEnabled: true,
    beginnerName: "Starter",
    beginnerGains:
      "lorem ipsum dolor sit amet consectetur adipiscing elit fuga dolore qui nostrud do quas rerum fugiat magna culpa expedita occaecat aute eu provident quo laboris quibusdam facere voluptatum deserunt eiu",
    advancedEnabled: false,
    advancedName: "Advanced",
    advancedGains: "",
  },

  pricing: {
    price: 300000,
    currency: "NGN",
    couponCode: "",
  },

  stages: [
    {
      _id: "6b1162addfe5756162eec4ca",
      title: "Onboarding & Discovery",
      description: "This is a test project",
      duration: 1,
      resources: [],
      tasks: [],
    },
    {
      _id: "6b1162badfe5756162eec4d2",
      title: "Onboarding & Discovery",
      description: "This is a test project",
      duration: 1,
      resources: [],
      tasks: [],
    },
  ],

  whoIsFor:
    "lorem ipsum dolor sit amet consectetur adipiscing elit fuga dolore qui nostrud do quas rerum fugiat magna culpa expedita occaecat aute eu provident quo laboris quibusdam facere voluptatum deserunt eiu",
  whatTalents:
    "lorem ipsum dolor sit amet consectetur adipiscing elit fuga dolore qui nostrud do quas rerum fugiat magna culpa expedita occaecat aute eu provident quo laboris quibusdam facere voluptatum deserunt eiu",
  careers: ["react", "vue"],
  skills: ["figma", "adobe"],

  duration: "2 weeks",
  durationText: "2 weeks",
  companiesCount: 1,
  companiesCountText: "1 company",
  buttonLabel: "Experience Data Analytics",
};

// Merges incoming server response with baseline design data
export const createTrackDetail = (
  exp?: IPublishedWorkExperience | WorkExperienceTrackDetail | null
): WorkExperienceTrackDetail => {
  if (!exp) return DEFAULT_TRACK_DETAIL;

  const typeName = exp.type?.name || DEFAULT_TRACK_DETAIL.name;
  const slug = exp.type?.name
    ? exp.type.name.toLowerCase().trim().replace(/\s+/g, "-")
    : exp._id;

  // Calculate duration
  const totalWeeks =
    Array.isArray(exp.stages) && exp.stages.length > 0
      ? exp.stages.reduce((acc, s) => acc + (s.duration || 1), 0)
      : 1;

  // Resolve cover/hero image (falls back safely until signed URL loads)
  const imageBase = process.env.NEXT_PUBLIC_IMAGE_BASE;
  const resolveImage = (img?: string) => {
    if (!img) return DEFAULT_TRACK_DETAIL.heroImage;
    if (img.startsWith("http://") || img.startsWith("https://")) return img;
    if (img.startsWith("/")) return img;
    return imageBase ? `${imageBase}/${img}` : DEFAULT_TRACK_DETAIL.heroImage;
  };

  return {
    ...DEFAULT_TRACK_DETAIL,
    _id: exp._id,
    mongoId: exp._id,
    id: slug,
    name: typeName,
    title: exp.type?.name ? `${exp.type.name} Work Experience` : DEFAULT_TRACK_DETAIL.title,
    description: exp.description || DEFAULT_TRACK_DETAIL.description,
    coverImage: exp.coverImage,
    heroImage: resolveImage(exp.coverImage),
    status: exp.status || DEFAULT_TRACK_DETAIL.status,
    type: exp.type,
    industry: exp.industry,
    company: exp.company,
    level: exp.level,
    pricing: exp.pricing,
    stages: exp.stages || [],
    whoIsFor: exp.whoIsFor,
    whatTalents: exp.whatTalents,
    careers: normalizeStringList(exp.careers),
    skills: normalizeStringList(exp.skills),

    duration: `${totalWeeks} ${totalWeeks === 1 ? "week" : "weeks"}`,
    durationText: `${totalWeeks} ${totalWeeks === 1 ? "week" : "weeks"}`,
    companiesCount: exp.company?.name ? 1 : 0,
    companiesCountText: exp.company?.name ? "1 company" : "0 companies",
    buttonLabel: `Experience ${typeName}`,
  };
};

export const formatWorkExperienceTrack = createTrackDetail;

export const getTrackDetail = (id?: string): WorkExperienceTrackDetail => {
  if (!id) return DEFAULT_TRACK_DETAIL;
  return DEFAULT_TRACK_DETAIL;
};
