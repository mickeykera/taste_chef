'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bookmark,
  Carrot,
  ChefHat,
  Heart,
  LogOut,
  Settings2,
  ShoppingBasket,
  Sparkles,
} from 'lucide-react';
import { getAuthSession, clearAuthSession } from '@/lib/auth';
import { Brand } from '@/components/ui/brand';
import { Skeleton } from '@/components/ui/skeleton';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { cn } from '@/lib/cn';

const NAVIGATION = [
  { href: '/app/generate', label: 'Cook', fullLabel: 'Generate', icon: ChefHat },
  { href: '/app/pantry', label: 'Pantry', fullLabel: 'Pantry', icon: Carrot },
  { href: '/app/taste', label: 'Taste', fullLabel: 'Taste profile', icon: Heart },
  { href: '/app/saved', label: 'Saved', fullLabel: 'Saved & history', icon: Bookmark },
  { href: '/app/grocery', label: 'Basket', fullLabel: 'Grocery list', icon: ShoppingBasket },
  { href: '/app/profile', label: 'Settings', fullLabel: 'Profile & goals', icon: Settings2 },
];

function LoadingShell() {
  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="hidden border-r border-white/10 bg-inverse dark:bg-[#1a181b] md:block">
        <div className="sticky top-0 flex h-screen flex-col p-5">
          <Brand inverse />
          <div className="mt-10 space-y-2">
            {NAVIGATION.map((item) => (
              <Skeleton key={item.href} className="h-10 w-full bg-white/10" />
            ))}
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-hairline px-4 py-3 md:hidden">
          <Brand />
          <Skeleton className="h-8 w-8 rounded-full" />
        </header>
        <div className="mx-auto w-full max-w-[1120px] space-y-6 px-4 py-8 sm:px-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="mt-8 h-64 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      const session = await getAuthSession();
      if (!session) {
        router.push('/auth/login');
        return;
      }
      setUserEmail(session.email);
      setIsDemo(session.isDemo);
      setLoading(false);
    }
    void checkAuth();
  }, [router]);

  const handleSignOut = async () => {
    await clearAuthSession();
    router.push('/');
  };

  if (loading) return <LoadingShell />;

  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[264px_minmax(0,1fr)]">
      <a
        href="#app-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-inverse focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-inverse-foreground"
      >
        Skip to content
      </a>

      {/* Desktop rail */}
      <aside className="hidden border-r border-white/10 bg-inverse dark:bg-[#1a181b] md:block">
        <div className="sticky top-0 flex h-screen flex-col px-4 py-5 text-inverse-foreground">
          <Link href="/app/generate" aria-label="TasteChef home" className="px-2 py-2">
            <Brand inverse />
          </Link>

          {isDemo ? (
            <div className="mx-1 mt-4 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-inverse-foreground/80">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Demo session
            </div>
          ) : null}

          <nav aria-label="App" className="mt-6 flex-1 space-y-1">
            {NAVIGATION.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-11 items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-inverse-foreground/65 hover:bg-white/[0.06] hover:text-inverse-foreground',
                  )}
                >
                  <Icon
                    className="h-[18px] w-[18px]"
                    strokeWidth={active ? 2.1 : 1.8}
                    aria-hidden="true"
                  />
                  {item.fullLabel}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="flex items-center gap-2 px-2">
              <ThemeToggle inverse />
              <p className="min-w-0 flex-1 truncate text-[12px] text-inverse-foreground/55">
                {userEmail}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-2 flex h-10 w-full items-center gap-3 rounded-full px-4 text-[13px] font-medium text-inverse-foreground/65 transition-colors hover:bg-white/[0.06] hover:text-inverse-foreground"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-hairline bg-background/90 px-4 py-3 backdrop-blur md:hidden">
          <Link href="/app/generate" aria-label="TasteChef home" className="flex items-center gap-2">
            <Brand />
            {isDemo ? (
              <span className="rounded-full border border-hairline px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Demo
              </span>
            ) : null}
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
            >
              <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main
          id="app-main"
          className="mx-auto w-full max-w-[1120px] px-4 pb-28 pt-7 sm:px-6 md:pb-14 md:pt-10 lg:px-10"
        >
          {children}
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav
        aria-label="App"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="mx-auto flex max-w-lg items-stretch px-1">
          {NAVIGATION.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-1 flex-col items-center gap-1 px-0.5 pb-2 pt-2.5 text-[9.5px] font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon
                  className="h-[19px] w-[19px]"
                  strokeWidth={active ? 2.2 : 1.8}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
