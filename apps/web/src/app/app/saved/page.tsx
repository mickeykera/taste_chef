'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Check, CirclePlus, History, Lightbulb } from 'lucide-react';
import type { GeneratedRecipe } from '@tastechef/shared';
import { getAuthSession } from '@/lib/auth';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton } from '@/components/ui/skeleton';
import { StaticChip } from '@/components/ui/chip';

type Tab = 'saved' | 'one_away' | 'history';

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function SavedRecipesPage() {
  const [saved, setSaved] = useState<
    Array<{ id: string; generated_recipe: GeneratedRecipe; created_at: string }>
  >([]);
  const [history, setHistory] = useState<GeneratedRecipe[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('saved');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const session = await getAuthSession();
      if (!session) return;

      const [savedData, historyData] = await Promise.all([
        api.recipes.saved(session.token),
        api.recipes.history(session.token),
      ]);

      setSaved(savedData);
      setHistory(historyData);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not load your recipes.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const oneAwayRecipes = history.filter((recipe) => {
    const missing = recipe.ingredients.filter((ingredient) => !ingredient.in_pantry);
    return missing.length === 1;
  });

  return (
    <div className="space-y-8">
      <PageHeader
        meta="Library"
        title="Saved, history, almost-there."
        description="Everything you kept, everything you cooked, and the recipes that only need one more ingredient."
      />

      <SegmentedControl
        label="Recipe library view"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'saved', label: 'Saved', count: saved.length },
          { value: 'one_away', label: 'One away', count: oneAwayRecipes.length },
          { value: 'history', label: 'History', count: history.length },
        ]}
        className="grid-cols-3"
      />

      {loading ? (
        <ListSkeleton rows={4} />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={loadData} />
      ) : activeTab === 'saved' ? (
        saved.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Nothing saved yet"
            description="Generate a recipe you like and choose Save. It will appear here without the search."
            action={
              <Link
                href="/app/generate"
                className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Generate recipes
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {saved.map(({ id, generated_recipe: recipe }) => {
              const missing = recipe.ingredients.filter((ingredient) => !ingredient.in_pantry);
              return (
                <Card key={id} className="min-w-0 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <StaticChip>{titleCase(recipe.meal_slot)}</StaticChip>
                      <h3 className="mt-2.5 text-[17px] font-medium leading-snug tracking-[-0.02em] text-foreground">
                        {recipe.title}
                      </h3>
                    </div>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-foreground">
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-body">{recipe.why_it_fits}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {recipe.ingredients.slice(0, 6).map((ingredient, index) => (
                      <span
                        key={`${ingredient.name}-${index}`}
                        className="inline-flex items-center gap-1 rounded-full border border-hairline px-2.5 py-1 text-[11px] text-body"
                      >
                        {ingredient.in_pantry ? (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <CirclePlus className="h-3 w-3" aria-hidden="true" />
                        )}
                        {ingredient.name}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-[11.5px] text-muted-foreground">
                    {missing.length === 0
                      ? 'All ingredients already in your pantry'
                      : `${missing.length} missing ingredient${missing.length === 1 ? '' : 's'}`}
                  </p>
                </Card>
              );
            })}
          </div>
        )
      ) : activeTab === 'one_away' ? (
        oneAwayRecipes.length === 0 ? (
          <EmptyState
            icon={Lightbulb}
            title="No almost-there recipes"
            description="Generate a few more meals. Any recipe with exactly one missing ingredient will show up here."
          />
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-surface px-4 py-3.5 text-[13px] leading-relaxed text-body">
              <span className="font-medium text-foreground">One quick shop.</span> These recipes need
              exactly one extra ingredient.
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {oneAwayRecipes.map((recipe) => {
                const missing = recipe.ingredients.find((ingredient) => !ingredient.in_pantry);
                return (
                  <Card key={recipe.id} className="min-w-0 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <StaticChip>{titleCase(recipe.meal_slot)}</StaticChip>
                        <h3 className="mt-2.5 text-[17px] font-medium leading-snug tracking-[-0.02em] text-foreground">
                          {recipe.title}
                        </h3>
                      </div>
                      {missing ? (
                        <StaticChip tone="inverse">Need {missing.name}</StaticChip>
                      ) : null}
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-body">
                      {recipe.why_it_fits}
                    </p>
                    <p className="mt-3 text-[11.5px] text-muted-foreground">
                      {recipe.prep_time_min + recipe.cook_time_min} min · {recipe.servings} servings
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        )
      ) : history.length === 0 ? (
        <EmptyState
          icon={History}
          title="No cooking history yet"
          description="Every recipe you generate is listed here so you can come back to it later."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-hairline bg-card">
          {history.map((recipe, index) => (
            <div
              key={recipe.id}
              className={
                index === 0
                  ? 'flex flex-wrap items-center justify-between gap-3 px-5 py-4'
                  : 'flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-5 py-4'
              }
            >
              <div className="min-w-0">
                <h3 className="truncate text-sm font-medium text-foreground">{recipe.title}</h3>
                <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
                  {recipe.why_it_fits}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StaticChip>{titleCase(recipe.meal_slot)}</StaticChip>
                <span className="text-[11.5px] tabular-nums text-muted-foreground">
                  {recipe.prep_time_min + recipe.cook_time_min} min
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
