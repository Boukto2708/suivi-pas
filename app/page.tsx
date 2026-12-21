import { getGoalForYear } from "@/lib/actions/goals";
import { listEntriesForYear } from "@/lib/actions/entries";
import { listActivityGoals } from "@/lib/actions/activityGoals";
import { listRewards } from "@/lib/actions/rewards";
import { clearActiveProfile, getActiveProfileId, listProfiles } from "@/lib/actions/profiles";
import {
  completedGoalsCount,
  computeMonthlyRecap,
  computeStreak,
  currentYear,
  profileAvatar,
  progressPercent,
  totalStepsWalked,
} from "@/lib/calculations";
import { GoalSetup } from "@/components/GoalSetup";
import { ProgressDisplay } from "@/components/ProgressDisplay";
import { AddStepsForm } from "@/components/AddStepsForm";
import { EntriesHistory } from "@/components/EntriesHistory";
import { ActivityGoalsSection } from "@/components/ActivityGoalsSection";
import { RewardsSection } from "@/components/RewardsSection";
import { ConfettiOverlay } from "@/components/Confetti";
import { ProfileSelector } from "@/components/ProfileSelector";
import { MonthlyRecapCard } from "@/components/MonthlyRecap";
import { ShareCard } from "@/components/ShareCard";
import { SuggestionBanner } from "@/components/SuggestionBanner";

export const dynamic = "force-dynamic";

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
        <h1 className="text-center text-4xl font-bold">
          🏃{" "}
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "linear-gradient(90deg, var(--accent), var(--course))" }}
          >
            Bastide summerbody
          </span>
        </h1>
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

  const [goal, entries, activityGoals, rewards, nextYearGoal] = await Promise.all([
    getGoalForYear(activeProfile.id, year),
    listEntriesForYear(activeProfile.id, year),
    listActivityGoals(activeProfile.id),
    listRewards(activeProfile.id),
    isPreparingNextYear ? getGoalForYear(activeProfile.id, nextYear) : Promise.resolve(null),
  ]);
  const streak = computeStreak(activityGoals);
  const completedCount = completedGoalsCount(activityGoals);
  const monthlyRecap = computeMonthlyRecap(entries, activityGoals, now);
  const pendingSuggestionGoal = activeProfile.pending_suggestion_goal_id
    ? activityGoals.find((g) => g.id === activeProfile.pending_suggestion_goal_id)
    : undefined;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <ConfettiOverlay />
      <div className="flex items-center justify-between">
        <span className="text-lg text-muted">
          {profileAvatar(activeProfile.name)} {activeProfile.name}
        </span>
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

      {pendingSuggestionGoal && (
        <SuggestionBanner
          profileId={activeProfile.id}
          goalId={pendingSuggestionGoal.id}
          goalLabel={pendingSuggestionGoal.label}
        />
      )}

      {isPreparingNextYear && (
        <div className="w-full rounded-2xl border border-border bg-surface p-6 flex flex-col gap-4">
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
          <ProgressDisplay goal={goal} entries={entries} />
          <ShareCard
            profileName={activeProfile.name}
            year={year}
            walked={totalStepsWalked(entries)}
            target={goal.target_steps}
            pct={progressPercent(goal, entries)}
            goalsCompleted={completedCount}
            goalsTotal={activityGoals.length}
            streak={streak}
          />
          <GoalSetup profileId={activeProfile.id} year={year} currentTarget={goal.target_steps} compact />
          <h2 className="text-2xl font-semibold mt-2">📅 Historique</h2>
          <EntriesHistory entries={entries} />
        </>
      )}

      <MonthlyRecapCard recap={monthlyRecap} now={now} />

      <ActivityGoalsSection
        profileId={activeProfile.id}
        goals={activityGoals}
        rewards={rewards}
        streak={streak}
      />
      <RewardsSection
        profileId={activeProfile.id}
        profiles={profiles}
        goals={activityGoals}
        rewards={rewards}
        completedCount={completedCount}
      />

      {goal && <AddStepsForm profileId={activeProfile.id} year={year} />}
    </main>
  );
}
