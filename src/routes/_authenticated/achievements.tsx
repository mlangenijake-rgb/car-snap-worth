import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDashboardData } from "@/lib/scan.functions";
import { ACHIEVEMENTS } from "@/lib/achievements";

export const Route = createFileRoute("/_authenticated/achievements")({
  head: () => ({ meta: [{ title: "Achievements · CarWorth" }] }),
  component: AchievementsPage,
});

function AchievementsPage() {
  const fn = useServerFn(getDashboardData);
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => fn() });
  const unlocked = new Set((data?.achievements ?? []).map((a) => a.code));
  const total = ACHIEVEMENTS.length;
  const got = ACHIEVEMENTS.filter((a) => unlocked.has(a.code)).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Achievements</h1>
        <p className="mt-2 text-muted-foreground">{got} of {total} unlocked.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {ACHIEVEMENTS.map((a) => {
          const isUnlocked = unlocked.has(a.code);
          return (
            <div
              key={a.code}
              className={`flex items-start gap-4 rounded-2xl border p-5 ${isUnlocked ? "border-primary/40 bg-primary/5 shadow-glow" : "border-border bg-card/40 opacity-60"}`}
            >
              <div className="text-4xl">{a.icon}</div>
              <div>
                <div className="font-display text-lg font-semibold">{a.name}</div>
                <p className="text-sm text-muted-foreground">{a.description}</p>
                <div className="mt-2 text-xs uppercase tracking-wide">
                  {isUnlocked ? <span className="text-primary">Unlocked</span> : <span className="text-muted-foreground">Locked</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
