import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDashboardData } from "@/lib/scan.functions";
import { Camera } from "lucide-react";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({ meta: [{ title: "History · CarWorth" }] }),
  component: HistoryPage,
});

function formatUsd(n: number | null | undefined) {
  if (!n || n <= 0) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n}`;
}

function HistoryPage() {
  const fn = useServerFn(getDashboardData);
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: () => fn() });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Your garage</h1>
        <p className="mt-2 text-muted-foreground">Every car you've scanned.</p>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : (data?.scans?.length ?? 0) === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center">
          <Camera className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">No scans yet.</p>
          <Link to="/app" className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Scan your first car
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data!.scans.map((s: any) => (
            <div key={s.id} className="overflow-hidden rounded-xl border border-border bg-card/60 backdrop-blur transition-all hover:border-primary/40">
              {data!.signedUrls[s.image_url] && (
                <img src={data!.signedUrls[s.image_url]} alt={`${s.make} ${s.model}`} className="aspect-video w-full object-cover" />
              )}
              <div className="p-4">
                <div className="text-xs text-muted-foreground">{s.year}</div>
                <div className="font-display font-semibold">{s.make} {s.model}</div>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{s.rarity}</span>
                  <span className="font-bold text-gradient-gold">{formatUsd(s.estimated_worth_usd)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
