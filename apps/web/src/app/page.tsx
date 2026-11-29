'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Carrot,
  ChefHat,
  ShieldCheck,
  Sparkles,
  Waves,
} from 'lucide-react';
import { setDemoSession } from '@/lib/auth';
import { Brand } from '@/components/ui/brand';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { StaticChip } from '@/components/ui/chip';

const FEATURES = [
  {
    icon: Waves,
    title: 'Texture rules',
    body: 'Hate mushrooms when slimy, fine when crispy or blended? Say it once, and the difference is respected in every recipe.',
  },
  {
    icon: Carrot,
    title: 'Pantry first',
    body: 'Meals start from what you already own, with anything expiring soon surfaced first instead of buried.',
  },
  {
    icon: ShieldCheck,
    title: 'Allergens by code',
    body: 'Hard restrictions are checked deterministically before a recipe reaches your screen — not left to a prompt.',
  },
];

export default function HomePage() {
  const router = useRouter();

  const handleLaunchDemo = () => {
    setDemoSession('demo@tastechef.app');
    router.push('/app/generate');
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link href="/" aria-label="TasteChef home">
          <Brand />
        </Link>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <Link
            href="/landing"
            className="hidden rounded-full px-4 py-2 text-[13px] font-medium text-body transition-colors hover:bg-surface hover:text-foreground sm:block"
          >
            About
          </Link>
          <Link
            href="/auth/login"
            className="rounded-full border border-hairline px-4 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-8 sm:px-8 sm:pt-14">
        <div className="grid gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div>
            <StaticChip className="mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              Pre-launch preview
            </StaticChip>
            <h1 className="max-w-xl text-[40px] leading-[1.02] tracking-[-0.05em] text-foreground sm:text-[58px]">
              Cooking that respects what you will actually eat.
            </h1>
            <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-body sm:text-[17px]">
              TasteChef writes recipes around your pantry, your texture dislikes and your diet
              goals. Not a generic list of dinners — three meals that fit the rules you set.
            </p>

            <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
              <Button size="lg" onClick={handleLaunchDemo}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Try the demo
              </Button>
              <Link
                href="/auth/login"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-hairline bg-background px-6 text-[15px] font-medium text-foreground transition-colors hover:bg-surface"
              >
                Create an account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <p className="mt-3 text-[12px] text-muted-foreground">
              The demo loads a sample pantry, taste profile and three generated recipes.
            </p>
          </div>

          {/* Product preview, drawn from the real UI vocabulary — no invented metrics */}
          <div className="relative">
            <div className="absolute -inset-x-4 -inset-y-4 -z-10 rounded-[28px] bg-surface/70 sm:-inset-x-6" aria-hidden="true" />
            <div className="overflow-hidden rounded-lg border border-hairline bg-card">
              <div className="flex items-center justify-between gap-3 border-b border-hairline px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-primary text-primary-foreground">
                    <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-[12.5px] font-medium text-foreground">Tonight&rsquo;s dinner</span>
                </div>
                <StaticChip>Dinner</StaticChip>
              </div>

              <div className="space-y-4 p-4 sm:p-5">
                <div>
                  <h2 className="text-[19px] leading-snug tracking-[-0.03em] text-foreground sm:text-[21px]">
                    Crispy garlic chicken with lemony greens
                  </h2>
                  <p className="mt-1 text-[12px] text-muted-foreground">
                    45 min · 2 servings · 5 of 6 in pantry
                  </p>
                </div>

                <div className="rounded-lg bg-surface px-3.5 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Why this fits you
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-body">
                    High protein for your maintenance goal, greens cooked until tender rather than
                    soft. No peanuts anywhere.
                  </p>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ['Chicken breast', true],
                    ['Spinach', true],
                    ['Garlic', true],
                    ['Chilli flakes', false],
                  ].map(([name, owned]) => (
                    <div
                      key={String(name)}
                      className="flex items-center gap-2 rounded-lg border border-hairline px-2.5 py-2"
                    >
                      <span
                        aria-hidden="true"
                        className={
                          owned
                            ? 'h-1.5 w-1.5 rounded-full bg-primary'
                            : 'h-1.5 w-1.5 rounded-full border border-muted-foreground/50'
                        }
                      />
                      <span className="truncate text-[12px] font-medium text-foreground">{name}</span>
                      <span className="ml-auto text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                        {owned ? 'Owned' : 'Missing'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="hairline-grid grid grid-cols-4">
                  {[
                    ['468', 'kcal'],
                    ['52g', 'protein'],
                    ['18g', 'carbs'],
                    ['21g', 'fat'],
                  ].map(([value, label]) => (
                    <div key={label} className="px-2 py-2.5 text-center">
                      <span className="block text-[14px] font-medium tabular-nums leading-none text-foreground">
                        {value}
                      </span>
                      <span className="mt-1 block text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <section aria-label="What TasteChef does" className="mt-16 border-t border-hairline pt-10">
          <div className="grid gap-8 sm:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title}>
                  <span className="grid h-9 w-9 place-items-center rounded-lg border border-hairline bg-card text-foreground">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3.5 text-[15px] font-medium tracking-[-0.02em] text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-body">{feature.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Safety notice"
          className="mt-12 flex flex-col gap-3 rounded-lg bg-surface px-5 py-4 sm:flex-row sm:items-start"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
          <p className="text-[12.5px] leading-relaxed text-body">
            <span className="font-medium text-foreground">Safety & medical notice.</span>{' '}
            TasteChef is an AI assistant, not medical advice. Automated allergen validation enforces
            identified restrictions, but always double-check ingredient labels and consult a
            healthcare provider for clinical conditions.
          </p>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col gap-3 border-t border-hairline px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="text-[11.5px] text-muted-foreground">
          TasteChef · Texture-aware recipe generation
        </p>
        <Link
          href="/landing"
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-body underline-offset-4 hover:text-foreground hover:underline"
        >
          Read the full overview
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </footer>
    </div>
  );
}
