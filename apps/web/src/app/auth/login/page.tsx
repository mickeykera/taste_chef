'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, ChefHat, Check, Moon, ShieldCheck, Sparkles, Waves } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { setDemoSession } from '@/lib/auth';
import { Brand } from '@/components/ui/brand';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { cn } from '@/lib/cn';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'login' ? 'login' : 'signup';

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const supabase = getSupabaseBrowserClient();

  const handleDemoLogin = () => {
    setDemoSession('demo@tastechef.app');
    router.push('/app/generate');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    const isSupabaseConfigured =
      process.env['NEXT_PUBLIC_SUPABASE_URL'] &&
      !process.env['NEXT_PUBLIC_SUPABASE_URL'].includes('your-project');

    if (!isSupabaseConfigured) {
      // Direct local demo sign in when Supabase cloud is not configured
      setDemoSession(email || 'demo@tastechef.app');
      setInfo('Local mode is active. Launching the app…');
      setTimeout(() => router.push('/app/generate'), 500);
      return;
    }

    try {
      if (mode === 'signup') {
        const { error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
        });

        if (signUpErr) {
          const msg = signUpErr.message || '';
          if (
            msg.toLowerCase().includes('fetch') ||
            msg.includes('NetworkError') ||
            signUpErr.name === 'AuthRetryableFetchError'
          ) {
            setDemoSession(email);
            setInfo(`Could not reach Supabase. Signed in locally as ${email}.`);
            setTimeout(() => router.push('/app/generate'), 600);
            return;
          }
          throw signUpErr;
        }

        setInfo('Account created. Check your email to confirm, or sign in.');
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInErr) {
          const msg = signInErr.message || '';
          if (
            msg.toLowerCase().includes('fetch') ||
            msg.includes('NetworkError') ||
            signInErr.name === 'AuthRetryableFetchError'
          ) {
            setDemoSession(email);
            setInfo(`Could not reach Supabase. Signed in locally as ${email}.`);
            setTimeout(() => router.push('/app/generate'), 600);
            return;
          }
          throw signInErr;
        }

        router.push('/app/generate');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred';
      if (
        msg.toLowerCase().includes('fetch') ||
        msg.includes('NetworkError') ||
        (typeof err === 'object' &&
          err !== null &&
          'name' in err &&
          (err as { name: string }).name === 'AuthRetryableFetchError')
      ) {
        setDemoSession(email || 'demo@tastechef.app');
        setInfo('Supabase unreachable. Switched to local demo mode. Launching…');
        setTimeout(() => router.push('/app/generate'), 600);
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      {/* Form side */}
      <div className="flex flex-col">
        <header className="flex items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href="/" aria-label="TasteChef home">
            <Brand />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link
              href="/landing"
              className="hidden text-[13px] font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline sm:block"
            >
              About TasteChef
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="w-full max-w-[420px] py-6">
            <p className="field-label mb-2">
              {mode === 'login' ? 'Welcome back' : 'Create account'}
            </p>
            <h1 className="text-[32px] leading-[1.06] tracking-[-0.04em] text-foreground sm:text-[38px]">
              {mode === 'login'
                ? 'Pick up where your kitchen left off.'
                : 'Start with the food you actually like.'}
            </h1>
            <p className="mt-3 text-[14.5px] leading-relaxed text-body">
              {mode === 'login'
                ? 'Sign in to your pantry, taste rules and saved recipes.'
                : 'An account keeps your pantry, texture rules and saved recipes in one place.'}
            </p>

            <Button
              variant="inverse"
              size="lg"
              className="mt-7 w-full"
              onClick={handleDemoLogin}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Explore in demo mode
            </Button>
            <p className="mt-2 text-center text-[11.5px] text-muted-foreground">
              No setup. Loads a sample pantry and taste profile.
            </p>

            <div className="my-6 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-hairline" />
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                or with email
              </span>
              <span className="h-px flex-1 bg-hairline" />
            </div>

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-hairline bg-surface p-1"
            >
              {(['login', 'signup'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab}
                  onClick={() => {
                    setMode(tab);
                    setError(null);
                    setInfo(null);
                  }}
                  className={cn(
                    'h-9 rounded-md text-[13px] font-medium transition-colors',
                    mode === tab
                      ? 'bg-background text-foreground shadow-[0_1px_2px_rgba(20,19,20,0.06)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {tab === 'login' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="chef@example.com"
                />
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-lg border border-hairline bg-surface p-3.5 text-[12.5px] leading-relaxed text-foreground"
                >
                  <p className="font-medium">Could not sign you in</p>
                  <p className="mt-0.5 text-body">{error}</p>
                  <button
                    type="button"
                    onClick={handleDemoLogin}
                    className="mt-2 inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Continue in demo mode
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {info ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-hairline bg-surface p-3.5 text-[12.5px] leading-relaxed text-body"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
                  {info}
                </div>
              ) : null}

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
              </Button>
            </form>

            <p className="mt-5 text-[11.5px] leading-relaxed text-muted-foreground">
              TasteChef is an AI assistant, not medical advice. Always check ingredient labels for
              allergens.
            </p>
          </div>
        </main>
      </div>

      {/* Editorial side */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-l border-white/10 bg-inverse px-12 py-10 text-inverse-foreground dark:bg-[#1a181b] lg:flex">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-inverse-foreground/55">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-primary text-primary-foreground">
            <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          Recipes that fit how you eat
        </div>

        <div className="max-w-md">
          <p className="text-[34px] leading-[1.07] tracking-[-0.04em]">
            &ldquo;Mushrooms are fine. Slimy mushrooms are not.&rdquo;
          </p>
          <p className="mt-5 text-[14px] leading-relaxed text-inverse-foreground/65">
            TasteChef is built around that distinction. Say what bothers you, and when it is
            acceptable, and every recipe is written around the rule.
          </p>

          <ul className="mt-9 space-y-4 border-t border-white/10 pt-7">
            {[
              {
                icon: Waves,
                title: 'Texture, not just flavour',
                copy: 'Track sliminess, graininess and crunch — plus the preparations that make them okay.',
              },
              {
                icon: ShieldCheck,
                title: 'Allergens checked by code',
                copy: 'Hard restrictions are validated deterministically before a recipe reaches the screen.',
              },
              {
                icon: Moon,
                title: 'Starts from your pantry',
                copy: 'Ingredients you already own come first, with expiring items flagged to use next.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex gap-3.5">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 text-inverse-foreground/80">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-medium">{item.title}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-relaxed text-inverse-foreground/55">
                      {item.copy}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="text-[11px] uppercase tracking-[0.16em] text-inverse-foreground/55">
          Pre-launch preview · TasteChef
        </p>
      </aside>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-background">
          <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            />
            Loading…
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
