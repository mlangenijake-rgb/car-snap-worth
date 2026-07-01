import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { ACHIEVEMENTS, evaluateAchievements } from "@/lib/achievements";

const ScanInput = z.object({
  imagePath: z.string().min(1), // storage path inside car-photos bucket
});

export const scanCar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ScanInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Enforce 3-per-day limit
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    const { count, error: countErr } = await supabase
      .from("car_scans")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since.toISOString());
    if (countErr) throw new Error(countErr.message);
    if ((count ?? 0) >= 3) {
      throw new Error("Daily limit reached: 3 scans per day. Come back tomorrow!");
    }

    // Get a signed URL for the AI to fetch the image
    const { data: signed, error: signErr } = await supabase.storage
      .from("car-photos")
      .createSignedUrl(data.imagePath, 600);
    if (signErr || !signed?.signedUrl) throw new Error(signErr?.message ?? "Could not access image");

    const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
    if (!LOVABLE_API_KEY) throw new Error("AI is not configured");

    const systemPrompt = `You are CarWorth, an expert automotive appraiser and rarity analyst.
Given a photo of a car, identify it and respond ONLY with strict JSON matching this schema:
{
  "make": string,
  "model": string,
  "year": string,         // best estimate, e.g. "2018" or "2015-2019"
  "rarity": string,       // one of "Common","Uncommon","Rare","Very Rare","Legendary"
  "rarity_score": number, // 0-100
  "estimated_worth_usd": number,
  "worth_low_usd": number,
  "worth_high_usd": number,
  "summary": string,      // 1-2 sentences about the car
  "upgrade_recommendations": [
    { "title": string, "category": string, "description": string, "estimated_cost_usd": number }
  ]
}
Provide 4-6 upgrade recommendations spanning performance, aesthetics, and practicality.
If the image is not a car, set make="Unknown", model="Not a car", rarity_score=0, worths=0, and explain in summary.`;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: "Analyze this car photo." },
              { type: "image_url", image_url: { url: signed.signedUrl } },
            ],
          },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiRes.ok) {
      const txt = await aiRes.text();
      if (aiRes.status === 429) throw new Error("AI is busy right now, try again in a moment.");
      if (aiRes.status === 402) throw new Error("AI credits exhausted. Please contact support.");
      throw new Error(`AI error: ${txt.slice(0, 200)}`);
    }

    const aiJson = await aiRes.json();
    const content: string = aiJson?.choices?.[0]?.message?.content ?? "{}";
    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error("AI returned an invalid response. Try again.");
    }

    const { data: publicUrl } = supabase.storage.from("car-photos").getPublicUrl(data.imagePath);

    const insertRow = {
      user_id: userId,
      image_url: data.imagePath, // keep storage path; signed URLs generated on read
      make: String(parsed.make ?? "Unknown"),
      model: String(parsed.model ?? "Unknown"),
      year: String(parsed.year ?? ""),
      rarity: String(parsed.rarity ?? "Common"),
      rarity_score: Number(parsed.rarity_score ?? 0),
      estimated_worth_usd: Math.max(0, Math.round(Number(parsed.estimated_worth_usd ?? 0))),
      worth_low_usd: Math.max(0, Math.round(Number(parsed.worth_low_usd ?? 0))),
      worth_high_usd: Math.max(0, Math.round(Number(parsed.worth_high_usd ?? 0))),
      summary: String(parsed.summary ?? ""),
      upgrade_recommendations: parsed.upgrade_recommendations ?? [],
      raw: parsed,
    };

    const { data: inserted, error: insErr } = await supabase
      .from("car_scans")
      .insert(insertRow)
      .select()
      .single();
    if (insErr) throw new Error(insErr.message);

    // Achievements
    const { count: totalScans } = await supabase
      .from("car_scans")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    const { data: existingAch } = await supabase
      .from("user_achievements")
      .select("code")
      .eq("user_id", userId);

    const already = new Set((existingAch ?? []).map((a: { code: string }) => a.code));
    const newlyUnlocked = evaluateAchievements({
      totalScans: totalScans ?? 0,
      alreadyUnlocked: already,
      latestRarityScore: insertRow.rarity_score,
      latestWorthUsd: insertRow.estimated_worth_usd,
      latestSummaryLower: (insertRow.summary + " " + insertRow.make + " " + insertRow.model).toLowerCase(),
    });

    if (newlyUnlocked.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("user_achievements")
        .insert(newlyUnlocked.map((code) => ({ user_id: userId, code })));
    }

    const unlockedDetails = newlyUnlocked
      .map((c) => ACHIEVEMENTS.find((a) => a.code === c))
      .filter(Boolean);

    return {
      scan: inserted,
      publicUrl: publicUrl?.publicUrl ?? null,
      remainingToday: Math.max(0, 3 - ((count ?? 0) + 1)),
      newAchievements: unlockedDetails,
    };
  });

const SignedUrlInput = z.object({ paths: z.array(z.string()).max(50) });
export const getSignedUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SignedUrlInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: signed, error } = await context.supabase.storage
      .from("car-photos")
      .createSignedUrls(data.paths, 3600);
    if (error) throw new Error(error.message);
    const map: Record<string, string> = {};
    signed?.forEach((s) => {
      if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
    });
    return map;
  });

export const getDashboardData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);

    const [{ count: usedToday }, { data: scans }, { data: ach }] = await Promise.all([
      supabase.from("car_scans").select("id", { count: "exact", head: true })
        .eq("user_id", userId).gte("created_at", since.toISOString()),
      supabase.from("car_scans").select("*").eq("user_id", userId)
        .order("created_at", { ascending: false }).limit(20),
      supabase.from("user_achievements").select("code, unlocked_at").eq("user_id", userId),
    ]);

    const paths = (scans ?? []).map((s: { image_url: string }) => s.image_url);
    let urlMap: Record<string, string> = {};
    if (paths.length) {
      const { data: signed } = await supabase.storage.from("car-photos").createSignedUrls(paths, 3600);
      signed?.forEach((s) => { if (s.path && s.signedUrl) urlMap[s.path] = s.signedUrl; });
    }

    return {
      usedToday: usedToday ?? 0,
      dailyLimit: 3,
      remaining: Math.max(0, 3 - (usedToday ?? 0)),
      scans: scans ?? [],
      achievements: ach ?? [],
      signedUrls: urlMap,
    };
  });
