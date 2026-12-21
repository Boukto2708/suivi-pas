export interface Profile {
  id: string;
  name: string;
  created_at: string;
}

export interface StepGoal {
  id: string;
  profile_id: string;
  year: number;
  target_steps: number;
  created_at: string;
  updated_at: string;
}

export type StepEntrySource = "healthkit" | null;

export interface StepEntry {
  id: string;
  profile_id: string;
  year: number;
  date: string;
  steps: number;
  note: string | null;
  source: StepEntrySource;
  created_at: string;
}

export type ActivityType = "course" | "marche" | "velo";

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  course: "Course",
  marche: "Marche",
  velo: "Vélo",
};

export interface ProgramSession {
  title: string;
  duration: string;
  detail: string;
}

export interface ActivityGoal {
  id: string;
  profile_id: string;
  label: string;
  type: ActivityType;
  completed_at: string | null;
  program: ProgramSession[] | null;
  program_progress: number;
  created_at: string;
}

export interface Reward {
  id: string;
  profile_id: string;
  label: string;
  threshold: number;
  created_at: string;
}
