import type { MonthlyRecap } from "@/lib/calculations";

const MONTH_NAMES = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

export function MonthlyRecapCard({ recap, now = new Date() }: { recap: MonthlyRecap; now?: Date }) {
  return (
    <div className="w-full rounded-2xl border border-border bg-surface p-6 flex flex-col gap-2">
      <h2 className="text-2xl font-semibold">🗓️ Ce mois-ci ({MONTH_NAMES[now.getMonth()]})</h2>
      <div className="flex gap-6">
        <div>
          <p className="text-3xl font-bold font-mono tabular-nums text-accent">
            {formatSteps(recap.stepsWalked)}
          </p>
          <p className="text-lg text-muted">pas marchés</p>
        </div>
        <div>
          <p className="text-3xl font-bold font-mono tabular-nums" style={{ color: "var(--course)" }}>
            {recap.goalsCompleted}
          </p>
          <p className="text-lg text-muted">défis complétés</p>
        </div>
      </div>
    </div>
  );
}
