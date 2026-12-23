import { getGoalForYear } from "@/lib/actions/goals";
import { listAllEntries, listEntriesForYear } from "@/lib/actions/entries";
import { listActivityGoals } from "@/lib/actions/activityGoals";
import { listRewards } from "@/lib/actions/rewards";
import { getActiveFamilyChallenge, sumStepsInRange } from "@/lib/actions/familyChallenges";
import { clearActiveProfile, getActiveProfileId, listProfiles } from "@/lib/actions/profiles";
import { completedGoalsCount, computeMonthlyRecap, computeStreak, currentYear, profileAvatar } from "@/lib/calculations";
import { GoalSetup } from "@/components/GoalSetup";
import { StepsDashboard } from "@/components/StepsDashboard";
import { AddStepsForm } from "@/components/AddStepsForm";
import { ActivityGoalsSection } from "@/components/ActivityGoalsSection";
import { FamilyChallengeCard } from "@/components/FamilyChallengeCard";
import { RewardsSection } from "@/components/RewardsSection";
import { ConfettiOverlay } from "@/components/Confetti";
import { ProfileSelector } from "@/components/ProfileSelector";
import { AppTabs } from "@/components/AppTabs";

export const dynamic = "force-dynamic";

function AppHeader({ name }: { name: string }) {
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-lg text-muted">
          {profileAvatar(name)} {name}
        </span>
        <form action={clearActiveProfile}>
          <button type="submit" className="text-lg text-muted underline underline-offset-4">
            Changer de profil
          </button>
        </form>
      </div>
      <h1 className="text-center text-4xl font-bold text-accent">🏃 Move or Die</h1>
    </>
  );
}

export default async function Home() {
  const profiles = await listProfiles();
  const activeProfileId = await getActiveProfileId();
  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  if (!activeProfile) {
    const statsEntries = await Promise.all(
      profiles.map(async (p) => {
        const goals = await listActivityGoals(p.id);
        return [
          p.id,
          { streak: computeStreak(goals), completed: completedGoalsCount(goals), total: goals.length },
        ] as const;
      })
    );
    const stats = Object.fromEntries(statsEntries);

    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
        <h1 className="text-center text-4xl font-bold text-accent">🏃 Move or Die</h1>
        <ProfileSelector profiles={profiles} stats={stats} />
      </main>
    );
  }

  const year = currentYear();
  const nextYear = year + 1;
  const now = new Date();
  // Dernière quinzaine de décembre : on laisse préparer l'objectif de l'année
  // suivante en avance, sans attendre le 1er janvier.
  const isPreparingNextYear = now.getMonth() === 11 && now.getDate() >= 20;

  const [goal, entries, allEntries, activityGoals, rewards, nextYearGoal, familyChallenge] = await Promise.all([
    getGoalForYear(activeProfile.id, year),
    listEntriesForYear(activeProfile.id, year),
    listAllEntries(activeProfile.id),
    listActivityGoals(activeProfile.id),
    listRewards(activeProfile.id),
    isPreparingNextYear ? getGoalForYear(activeProfile.id, nextYear) : Promise.resolve(null),
    getActiveFamilyChallenge(),
  ]);
  const familyStepsInRange = familyChallenge
    ? await sumStepsInRange(familyChallenge.start_date, familyChallenge.end_date)
    : 0;
  const streak = computeStreak(activityGoals);
  const completedCount = completedGoalsCount(activityGoals);
  const monthlyRecap = computeMonthlyRecap(entries, activityGoals, now);

  const pasContent = (
    <>
      {isPreparingNextYear && (
        <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-4">
          <h2 className="text-2xl font-semibold">🎄 Objectif {nextYear}</h2>
          {!nextYearGoal ? (
            <GoalSetup profileId={activeProfile.id} year={nextYear} />
          ) : (
            <GoalSetup
              profileId={activeProfile.id}
              year={nextYear}
              currentTarget={nextYearGoal.target_steps}
              compact
            />
          )}
        </div>
      )}

      {!goal ? (
        <GoalSetup profileId={activeProfile.id} year={year} />
      ) : (
        <>
          <StepsDashboard
            profileId={activeProfile.id}
            profileName={activeProfile.name}
            goal={goal}
            entries={entries}
            allEntries={allEntries}
            goals={activityGoals}
            monthlyRecap={monthlyRecap}
            streak={streak}
            goalsCompleted={completedCount}
            goalsTotal={activityGoals.length}
          />
          <AddStepsForm profileId={activeProfile.id} year={year} />
        </>
      )}
    </>
  );

  const defisContent = (
    <>
      <FamilyChallengeCard challenge={familyChallenge} currentSteps={familyStepsInRange} />
      <ActivityGoalsSection
        profileId={activeProfile.id}
        goals={activityGoals}
        rewards={rewards}
        streak={streak}
        entries={entries}
        weeklyTarget={activeProfile.weekly_session_target}
      />
    </>
  );

  const recompensesContent = (
    <RewardsSection
      profileId={activeProfile.id}
      profiles={profiles}
      goals={activityGoals}
      rewards={rewards}
      completedCount={completedCount}
    />
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <ConfettiOverlay />
      <AppHeader name={activeProfile.name} />
      <AppTabs pas={pasContent} defis={defisContent} recompenses={recompensesContent} />
    </main>
  );
}
