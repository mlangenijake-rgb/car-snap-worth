import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getDashboardData, scanCar } from "@/lib/scan.functions";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { Button } from "@/components/ui/button";
import { Camera, Upload, Loader2, Sparkles, Wrench, Trophy } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [{ title: "Scan · CarWorth" }] }),
  component: ScanPage,
});

function formatUsd(n: number | null | undefined) {
  if (!n || n <= 0) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n}`;
}

function rarityColor(score: number | null | undefined) {
  const s = score ?? 0;
  if (s >= 80) return "text-gold";
  if (s >= 60) return "text-primary";
  if (s >= 40) return "text-foreground";
  return "text-muted-foreground";
}

function ScanPage() {
  const fnDashboard = useServerFn(getDashboardData);
  const fnScan = useServerFn(scanCar);
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => fnDashboard(),
  });

  const scanMutation = useMutation({
    mutationFn: async (imagePath: string) => fnScan({ data: { imagePath } }),
    onSuccess: (res) => {
      toast.success(`Identified: ${res.scan.make} ${res.scan.model}`);
      res.newAchievements?.forEach((a) => {
        if (a) toast.success(`🏆 Achievement unlocked: ${a.name}`);
      });
      setPreview(null);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function handleFile(file: File) {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return;

    if ((data?.remaining ?? 0) <= 0) {
      toast.error("Daily limit reached: 3 scans per day.");
      return;
    }

    setPreview(URL.createObjectURL(file));
    setUploading(true);

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${uid}/${Date.now()}.${ext}`;

    try {
      const { error: upErr } = await supabase.storage
        .from("car-photos")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;
      setUploading(false);
      scanMutation.mutate(path);
    } catch (err) {
      setUploading(false);
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  }

  const busy = uploading || scanMutation.isPending;
  const lastScan = data?.scans?.[0];
  const allAchievementCodes = new Set((data?.achievements ?? []).map((a) => a.code));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold md:text-4xl">
          Scan a <span className="text-gradient-gold">car</span>
        </h1>
        <p className="mt-2 text-muted-foreground">
          {isLoading ? "Loading…" : `${data?.remaining ?? 0} of ${data?.dailyLimit ?? 3} scans remaining today.`}
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card/60 p-6 backdrop-blur md:p-8">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />

        {preview ? (
          <div className="relative overflow-hidden rounded-xl border border-border">
            <img src={preview} alt="Scanning preview" className="aspect-video w-full object-cover" />
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-background/70 backdrop-blur-sm">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm">{uploading ? "Uploading photo…" : "AI is analyzing the car…"}</p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={(data?.remaining ?? 0) <= 0}
            className="group flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-background/40 px-6 py-16 text-center hover:border-primary/60 hover:bg-background/60 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="grid h-14 w-14 place-items-center rounded-full bg-gradient-gold shadow-glow transition-transform group-hover:scale-110">
              <Camera className="h-7 w-7 text-primary-foreground" />
            </div>
            <div>
              <p className="font-display text-lg font-semibold">Take or upload a photo</p>
              <p className="mt-1 text-sm text-muted-foreground">Any car. Any angle. We'll do the rest.</p>
            </div>
          </button>
        )}

        <div className="mt-4 flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => fileRef.current?.click()}
            disabled={busy || (data?.remaining ?? 0) <= 0}
          >
            <Upload className="mr-2 h-4 w-4" />
            {preview ? "Choose another" : "Choose photo"}
          </Button>
        </div>
      </div>

      {lastScan && (
        <ScanCard
          scan={lastScan}
          imageUrl={data?.signedUrls[lastScan.image_url] ?? null}
        />
      )}

      <div className="rounded-2xl border border-border bg-card/40 p-6 backdrop-blur">
        <div className="mb-4 flex items-center gap-2">
          <Trophy className="h-5 w-5 text-gold" />
          <h2 className="font-display text-lg font-semibold">Achievements</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = allAchievementCodes.has(a.code);
            return (
              <div
                key={a.code}
                className={`rounded-xl border p-4 ${unlocked ? "border-primary/40 bg-primary/5" : "border-border bg-background/40 opacity-60"}`}
              >
                <div className="text-2xl">{a.icon}</div>
                <div className="mt-2 font-semibold text-sm">{a.name}</div>
                <div className="text-xs text-muted-foreground">{a.description}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ScanCard({ scan, imageUrl }: { scan: any; imageUrl: string | null }) {
  const recs: any[] = Array.isArray(scan.upgrade_recommendations) ? scan.upgrade_recommendations : [];
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card/70 backdrop-blur">
      {imageUrl && (
        <img src={imageUrl} alt={`${scan.make} ${scan.model}`} className="aspect-video w-full object-cover" />
      )}
      <div className="space-y-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{scan.year}</div>
            <h2 className="font-display text-2xl font-bold md:text-3xl">
              {scan.make} {scan.model}
            </h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">{scan.summary}</p>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Estimated worth</div>
            <div className="font-display text-3xl font-bold text-gradient-gold">
              {formatUsd(scan.estimated_worth_usd)}
            </div>
            {scan.worth_low_usd > 0 && (
              <div className="text-xs text-muted-foreground">
                Range {formatUsd(scan.worth_low_usd)} – {formatUsd(scan.worth_high_usd)}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-border bg-background/40 p-4">
          <Sparkles className={`h-6 w-6 ${rarityColor(scan.rarity_score)}`} />
          <div className="flex-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">Rarity · {scan.rarity}</span>
              <span className={`font-mono ${rarityColor(scan.rarity_score)}`}>{scan.rarity_score}/100</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full bg-gradient-gold transition-all"
                style={{ width: `${Math.min(100, Math.max(0, scan.rarity_score ?? 0))}%` }}
              />
            </div>
          </div>
        </div>

        {recs.length > 0 && (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Wrench className="h-5 w-5 text-primary" />
              <h3 className="font-display text-lg font-semibold">Upgrade recommendations</h3>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {recs.map((r, i) => (
                <div key={i} className="rounded-xl border border-border bg-background/40 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-semibold">{r.title}</div>
                    <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                      {r.category}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>
                  {r.estimated_cost_usd > 0 && (
                    <div className="mt-2 text-xs text-primary">~{formatUsd(r.estimated_cost_usd)}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
