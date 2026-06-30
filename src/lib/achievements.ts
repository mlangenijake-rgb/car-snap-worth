export type Achievement = {
  code: string;
  name: string;
  description: string;
  icon: string;
};

export const ACHIEVEMENTS: Achievement[] = [
  { code: "first_scan", name: "First Ignition", description: "Scan your first car.", icon: "🚗" },
  { code: "collector_5", name: "Collector", description: "Scan 5 different cars.", icon: "📷" },
  { code: "garage_10", name: "Full Garage", description: "Scan 10 cars.", icon: "🏎️" },
  { code: "rarity_hunter", name: "Rarity Hunter", description: "Find a car with rarity 80+.", icon: "💎" },
  { code: "millionaire", name: "Million Dollar Find", description: "Scan a car worth $1M+.", icon: "💰" },
  { code: "exotic_spotter", name: "Exotic Spotter", description: "Identify an exotic or supercar.", icon: "🏁" },
];

export function evaluateAchievements(opts: {
  totalScans: number;
  alreadyUnlocked: Set<string>;
  latestRarityScore: number | null;
  latestWorthUsd: number | null;
  latestSummaryLower: string;
}): string[] {
  const newly: string[] = [];
  const add = (code: string) => {
    if (!opts.alreadyUnlocked.has(code)) newly.push(code);
  };
  if (opts.totalScans >= 1) add("first_scan");
  if (opts.totalScans >= 5) add("collector_5");
  if (opts.totalScans >= 10) add("garage_10");
  if ((opts.latestRarityScore ?? 0) >= 80) add("rarity_hunter");
  if ((opts.latestWorthUsd ?? 0) >= 1_000_000) add("millionaire");
  if (/exotic|supercar|hypercar|ferrari|lamborghini|bugatti|mclaren|koenigsegg|pagani/.test(opts.latestSummaryLower)) {
    add("exotic_spotter");
  }
  return newly;
}
