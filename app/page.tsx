import { getGoalForYear, listGoalsForProfile } from "@/lib/actions/goals";
import { listAllEntries, listEntriesForYear, listEntriesInRange } from "@/lib/actions/entries";
import { listActivityGoals } from "@/lib/actions/activityGoals";
import { listRewards } from "@/lib/actions/rewards";
import { getActiveFamilyChallenge, sumStepsInRange } from "@/lib/actions/familyChallenges";
import { getActiveProfileId, listProfiles } from "@/lib/actions/profiles";
import { completedGoalsCount, computeMonthlyRecap, computeStreak, currentYear, profileAvatar } from "@/lib/calculations";
import { GoalSetup } from "@/components/GoalSetup";
import { StepsDashboard } from "@/components/StepsDashboard";
import { AddStepsForm } from "@/components/AddStepsForm";
import { ActivityGoalsSection } from "@/components/ActivityGoalsSection";
import { FamilyChallengeCard } from "@/components/FamilyChallengeCard";
import { RewardsSection } from "@/components/RewardsSection";
import { ProfileTab } from "@/components/ProfileTab";
import { ConfettiOverlay } from "@/components/Confetti";
import { ProfileSelector } from "@/components/ProfileSelector";
import { AppTabs } from "@/components/AppTabs";

export const dynamic = "force-dynamic";

function AppHeader({ name }: { name: string }) {
  return (
    <>
      <p className="text-lg text-muted">
        {profileAvatar(name)} {name}
      </p>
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
  // suivante en avance, sans attendre le 1er janvier. La condition sur l'année
  // réelle évite de redéclencher ce prompt pendant toute l'année 2027, puisque
  // l'objectif 2027 a lui-même démarré en avance (27 décembre 2026).
  const isPreparingNextYear = now.getFullYear() === year && now.getMonth() === 11 && now.getDate() >= 20;

  const [goal, entries, allEntries, activityGoals, rewards, nextYearGoal, familyChallenge, allGoals] =
    await Promise.all([
      getGoalForYear(activeProfile.id, year),
      listEntriesForYear(activeProfile.id, year),
      listAllEntries(activeProfile.id),
      listActivityGoals(activeProfile.id),
      listRewards(activeProfile.id),
      isPreparingNextYear ? getGoalForYear(activeProfile.id, nextYear) : Promise.resolve(null),
      getActiveFamilyChallenge(),
      listGoalsForProfile(activeProfile.id),
    ]);
  const pastGoals = allGoals.filter((g) => g.year < year);
  const [familyStepsInRange, familyChallengeEntries] = familyChallenge
    ? await Promise.all([
        sumStepsInRange(familyChallenge.start_date, familyChallenge.end_date),
        listEntriesInRange(familyChallenge.start_date, familyChallenge.end_date),
      ])
    : [0, []];
  const streak = computeStreak(activityGoals);
  const completedCount = completedGoalsCount(activityGoals);
  const monthlyRecap = computeMonthlyRecap(entries, activityGoals, now);

  const pasContent = (
    <>
      {!goal ? (
        <GoalSetup profileId={activeProfile.id} year={year} />
      ) : (
        <>
          <StepsDashboard
            profileId={activeProfile.id}
            goal={goal}
            entries={entries}
            allEntries={allEntries}
            goals={activityGoals}
            monthlyRecap={monthlyRecap}
            streak={streak}
          />
          <AddStepsForm profileId={activeProfile.id} year={year} />
        </>
      )}
    </>
  );

  const defisContent = (
    <>
      <FamilyChallengeCard
        challenge={familyChallenge}
        currentSteps={familyStepsInRange}
        profiles={profiles}
        entries={familyChallengeEntries}
      />
      <ActivityGoalsSection
        profileId={activeProfile.id}
        profiles={profiles}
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

  const profilContent = (
    <ProfileTab
      profileId={activeProfile.id}
      profileName={activeProfile.name}
      profiles={profiles}
      pastGoals={pastGoals}
      allEntries={allEntries}
      isPreparingNextYear={isPreparingNextYear}
      nextYear={nextYear}
      nextYearGoal={nextYearGoal}
    />
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <ConfettiOverlay />
      <AppHeader name={activeProfile.name} />
      <AppTabs pas={pasContent} defis={defisContent} recompenses={recompensesContent} profil={profilContent} />
    </main>
  );
}
