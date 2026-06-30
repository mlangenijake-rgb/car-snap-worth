import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, Sparkles, Trophy, Wrench } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CarWorth — Snap a car. Know its rarity & worth." },
      { name: "description", content: "AI-powered car scanner. Take a photo, get instant rarity score, market value, and upgrade recommendations." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen">
      <header className="container mx-auto flex items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-gold shadow-glow">
            <Camera className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight">CarWorth</span>
        </div>
        <Link
          to="/auth"
          className="rounded-md border border-border bg-secondary px-4 py-2 text-sm font-medium hover:bg-accent transition-colors"
        >
          Sign in
        </Link>
      </header>

      <section className="container mx-auto px-6 pt-12 pb-20 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <Sparkles className="h-3 w-3 text-primary" />
            AI-powered car intelligence
          </div>
          <h1 className="font-display text-5xl font-bold leading-tight tracking-tight md:text-7xl">
            Snap a car.<br />
            <span className="text-gradient-gold">Know its worth.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            Point your camera at any car. CarWorth identifies it, scores its rarity,
            estimates its market value, and suggests upgrades — instantly.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link
              to="/auth"
              className="rounded-lg bg-gradient-gold px-6 py-3 font-semibold text-primary-foreground shadow-glow hover:opacity-90 transition-opacity"
            >
              Start scanning — it's free
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">3 scans per day · No card required</p>
        </div>

        <div className="mx-auto mt-20 grid max-w-5xl gap-6 md:grid-cols-3">
          {[
            { icon: Camera, title: "Snap & identify", body: "Upload a photo and our AI nails the make, model, and year." },
            { icon: Sparkles, title: "Rarity + value", body: "Get a rarity score and a real-world market estimate in seconds." },
            { icon: Wrench, title: "Upgrade ideas", body: "Personalized mods and improvements to make the ride yours." },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card/60 p-6 backdrop-blur transition-all hover:border-primary/40">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-lg bg-accent text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-12 max-w-5xl rounded-2xl border border-border bg-card/40 p-6 backdrop-blur md:p-8">
          <div className="flex items-start gap-4">
            <Trophy className="h-6 w-6 shrink-0 text-gold" />
            <div>
              <h3 className="font-display text-lg font-semibold">Earn achievements as you scan</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                First scan, rare spots, supercar finds, collector milestones — unlock badges for every ride you discover.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        CarWorth · Built for car enthusiasts
      </footer>
    </div>
  );
}
