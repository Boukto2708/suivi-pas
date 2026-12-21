import { getGoalForYear } from "@/lib/actions/goals";
import { listEntriesForYear } from "@/lib/actions/entries";
import { listActivityGoals } from "@/lib/actions/activityGoals";
import { listRewards } from "@/lib/actions/rewards";
import { clearActiveProfile, getActiveProfileId, listProfiles } from "@/lib/actions/profiles";
import { completedGoalsCount, computeStreak, currentYear } from "@/lib/calculations";
import { GoalSetup } from "@/components/GoalSetup";
import { ProgressDisplay } from "@/components/ProgressDisplay";
import { AddStepsForm } from "@/components/AddStepsForm";
import { EntriesHistory } from "@/components/EntriesHistory";
import { ActivityGoalsSection } from "@/components/ActivityGoalsSection";
import { RewardsSection } from "@/components/RewardsSection";
import { ConfettiOverlay } from "@/components/Confetti";
import { ProfileSelector } from "@/components/ProfileSelector";

export const dynamic = "force-dynamic";

export default async function Home() {
  const profiles = await listProfiles();
  const activeProfileId = await getActiveProfileId();
  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  if (!activeProfile) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
        <h1 className="text-center text-4xl font-bold">
          🏃{" "}
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "linear-gradient(90deg, var(--accent), var(--course))" }}
          >
            Bastide summerbody
          </span>
        </h1>
        <ProfileSelector profiles={profiles} />
      </main>
    );
  }

  const year = currentYear();
  const [goal, entries, activityGoals, rewards] = await Promise.all([
    getGoalForYear(activeProfile.id, year),
    listEntriesForYear(activeProfile.id, year),
    listActivityGoals(activeProfile.id),
    listRewards(activeProfile.id),
  ]);
  const streak = computeStreak(activityGoals);
  const completedCount = completedGoalsCount(activityGoals);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <ConfettiOverlay />
      <div className="flex items-center justify-between">
        <span className="text-lg text-muted">{activeProfile.name}</span>
        <form action={clearActiveProfile}>
          <button type="submit" className="text-lg text-muted underline underline-offset-4">
            Changer de profil
          </button>
        </form>
      </div>
      <h1 className="text-center text-4xl font-bold">
        🏃{" "}
        <span
          className="bg-clip-text text-transparent"
          style={{ backgroundImage: "linear-gradient(90deg, var(--accent), var(--course))" }}
        >
          Bastide summerbody
        </span>
      </h1>

      {!goal ? (
        <GoalSetup profileId={activeProfile.id} year={year} />
      ) : (
        <>
          <ProgressDisplay goal={goal} entries={entries} />
          <GoalSetup profileId={activeProfile.id} year={year} currentTarget={goal.target_steps} compact />
          <h2 className="text-2xl font-semibold mt-2">📅 Historique</h2>
          <EntriesHistory entries={entries} />
        </>
      )}

      <ActivityGoalsSection profileId={activeProfile.id} goals={activityGoals} streak={streak} />
      <RewardsSection profileId={activeProfile.id} rewards={rewards} completedCount={completedCount} />

      {goal && <AddStepsForm profileId={activeProfile.id} year={year} />}
    </main>
  );
}
