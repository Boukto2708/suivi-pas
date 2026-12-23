export interface Profile {
  id: string;
  name: string;
  weekly_session_target: number | null;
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
  // Exactement l'un des deux : threshold (nombre d'objectifs complétés) ou
  // activity_goal_id (défi précis à compléter pour la débloquer).
  threshold: number | null;
  activity_goal_id: string | null;
  // Cachée de la liste tant qu'elle n'est pas débloquée (effet de surprise).
  secret: boolean;
  created_at: string;
}

export interface FamilyChallengeMilestone {
  steps: number;
  reward: string;
}

export interface FamilyChallenge {
  id: string;
  label: string;
  target_steps: number;
  start_date: string;
  end_date: string;
  milestones: FamilyChallengeMilestone[];
  created_at: string;
}
