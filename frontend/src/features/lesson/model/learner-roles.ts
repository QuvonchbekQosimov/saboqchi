export const learnerRoles = [
  { id: "curious", label: "Qiziquvchan o‘quvchi" },
  { id: "skeptic", label: "Skeptik o‘quvchi" },
  { id: "examiner", label: "Sinovchi o‘quvchi" },
  { id: "summarizer", label: "Xulosachi o‘quvchi" },
  { id: "visualizer", label: "Chizma so‘raydigan o‘quvchi" },
] as const;

export const learnerCounts = [3, 4] as const;
export type LearnerCount = (typeof learnerCounts)[number];

export type LearnerId = (typeof learnerRoles)[number]["id"];
export type LearnerVideos = Partial<Record<LearnerId, { idle?: string; speaking?: string; poster?: string }>>;
