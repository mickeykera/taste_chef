'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChefHat, Sparkles, Target } from 'lucide-react';
import type { DietGuidance, GeneratedRecipe, MealSlot } from '@tastechef/shared';
import { getAuthSession } from '@/lib/auth';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardHeader } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented';
import { NumberStepper } from '@/components/ui/stepper';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { RecipeSkeleton } from '@/components/ui/skeleton';
import { RecipeCard, type RecipeRatingState } from '@/components/app/recipe-card';
import type { DietGoal } from '@tastechef/shared';

const MEAL_SLOTS: Array<{ value: MealSlot; label: string }> = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
];

const STRICTNESS_OPTIONS = [
  { value: 'pantry_only', label: 'Pantry only' },
  { value: 'allow_1', label: '+1 missing' },
  { value: 'allow_3', label: '+3 missing' },
  { value: 'allow_5', label: '+5 missing' },
  { value: 'any', label: 'Any' },
] as const;

const GOAL_LABELS: Record<DietGoal, string> = {
  lose_weight: 'Lose weight',
  maintain: 'Maintain',
  build_muscle: 'Build muscle',
  eat_healthier: 'Eat healthier',
};

type Strictness = (typeof STRICTNESS_OPTIONS)[number]['value'];

export default function GeneratePage() {
  const [mealSlot, setMealSlot] = useState<MealSlot>('dinner');
  const [maxTime, setMaxTime] = useState(45);
  const [servings, setServings] = useState(2);
  const [mood, setMood] = useState('');
  const [strictness, setStrictness] = useState<Strictness>('allow_3');
  const [goal, setGoal] = useState<DietGoal | null>(null);
  const [customDiets, setCustomDiets] = useState<DietGuidance[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<GeneratedRecipe[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [ratedMap, setRatedMap] = useState<Record<string, RecipeRatingState>>({});
  const [grocerySuccess, setGrocerySuccess] = useState<string | null>(null);

  useEffect(() => {
    async function loadGoal() {
      const session = await getAuthSession();
      if (!session) return;
      try {
        const profile = await api.profile.get(session.token);
        setGoal(profile.diet_goal);
        setCustomDiets(profile.custom_diets ?? []);
      } catch {
        // The generator still works without the profile read.
      }
    }
    void loadGoal();
  }, []);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setGrocerySuccess(null);

    try {
      const session = await getAuthSession();
      if (!session) throw new Error('You must be signed in.');

      const result = await api.recipes.generate(session.token, {
        meal_slot: mealSlot,
        max_time_min: maxTime,
        servings,
        strictness,
        mood: mood.trim() || undefined,
        custom_diets: customDiets,
      });

      setRecipes(result.recipes);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate recipes.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message: string) => {
    setGrocerySuccess(message);
    window.setTimeout(() => setGrocerySuccess(null), 4000);
  };

  const handleSave = async (recipeId: string) => {
    try {
      const session = await getAuthSession();
      if (!session) return;
      await api.recipes.save(session.token, recipeId);
      setSavedIds((prev) => new Set(prev).add(recipeId));
    } catch (err) {
      console.error('Failed to save recipe', err);
    }
  };

  const handleRate = async (recipeId: string, stars: number, tag?: string) => {
    try {
      const session = await getAuthSession();
      if (!session) return;

      const current = ratedMap[recipeId] || { stars, tags: [] };
      let newTags = current.tags;
      if (tag) {
        newTags = newTags.includes(tag)
          ? newTags.filter((item) => item !== tag)
          : [...newTags, tag];
      }

      setRatedMap((prev) => ({
        ...prev,
        [recipeId]: { stars: stars || current.stars, tags: newTags },
      }));

      await api.recipes.rate(session.token, {
        generated_recipe_id: recipeId,
        stars: stars || current.stars,
        tags: newTags,
      });
    } catch (err) {
      console.error('Failed to rate recipe', err);
    }
  };

  const handleAddToGrocery = async (recipe: GeneratedRecipe) => {
    try {
      const session = await getAuthSession();
      if (!session) return;

      const missing = recipe.ingredients.filter((ingredient) => !ingredient.in_pantry);
      if (missing.length === 0) {
        showToast('Everything for this recipe is already in your pantry.');
        return;
      }

      await api.grocery.create(session.token, {
        name: `For ${recipe.title}`,
        items: missing.map((item) => ({
          ingredient: item.name,
          quantity: item.quantity ?? undefined,
          unit: item.unit ?? undefined,
          checked: false,
        })),
      });

      showToast(`Added ${missing.length} missing ingredient${missing.length === 1 ? '' : 's'} to your basket.`);
    } catch (err) {
      console.error('Failed to add grocery list', err);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        meta="Cook"
        title="What are we making?"
        description="Set the meal, time and pantry rules. TasteChef writes three recipes around your taste profile — never from a generic list."
      />

      <Card className="p-5 sm:p-6">
        <div className="space-y-6">
          <div>
            <span className="field-label mb-2 block">Meal slot</span>
            <SegmentedControl
              label="Meal slot"
              options={MEAL_SLOTS}
              value={mealSlot}
              onChange={setMealSlot}
              className="grid-cols-2 sm:grid-cols-4"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <NumberStepper
              label="Max time"
              value={maxTime}
              displayValue={`${maxTime} min`}
              onChange={setMaxTime}
              min={10}
              max={120}
              step={5}
            />
            <NumberStepper
              label="Servings"
              value={servings}
              displayValue={`${servings} ${servings === 1 ? 'person' : 'people'}`}
              onChange={setServings}
              min={1}
              max={8}
            />
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <span className="field-label">Pantry match</span>
              <span className="text-[11.5px] text-muted-foreground">
                How many missing ingredients you will accept
              </span>
            </div>
            <SegmentedControl
              label="Pantry strictness"
              options={STRICTNESS_OPTIONS.map((option) => ({ ...option }))}
              value={strictness}
              onChange={setStrictness}
              className="grid-cols-2 sm:grid-cols-5"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_240px]">
            <div>
              <label htmlFor="mood" className="field-label mb-2 block">
                Mood or cuisine <span className="normal-case tracking-normal">(optional)</span>
              </label>
              <Input
                id="mood"
                type="text"
                placeholder="Cosy comfort food, crispy textures, something with lentils…"
                value={mood}
                onChange={(event) => setMood(event.target.value)}
              />
            </div>
            <div>
              <span className="field-label mb-2 block">Diet goal</span>
              <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-hairline px-3.5">
                <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
                  <Target className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{goal ? GOAL_LABELS[goal] : 'Not set'}</span>
                </span>
                <Link
                  href="/app/profile"
                  className="shrink-0 text-[11.5px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Edit
                </Link>
              </div>
            </div>
          </div>

          {error ? <ErrorState message={error} onRetry={handleGenerate} compact /> : null}

          <Button
            size="lg"
            className={loading ? 'w-full disabled:opacity-100' : 'w-full'}
            onClick={handleGenerate}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? (
              <>
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  aria-hidden="true"
                />
                Writing recipes…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Generate three recipes
              </>
            )}
          </Button>
        </div>
      </Card>

      <section aria-labelledby="results-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="results-heading" className="text-[20px] font-medium tracking-[-0.025em] text-foreground">
              {recipes.length > 0 ? `${recipes.length} recipes for ${mealSlot}` : 'Your recipes'}
            </h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {recipes.length > 0
                ? 'Built around your pantry, texture rules and allergens.'
                : 'Three results will appear here, each with the reason it fits.'}
            </p>
          </div>
          {goal ? (
            <span className="text-[11.5px] text-muted-foreground">
              Goal: {GOAL_LABELS[goal]} · from your profile
            </span>
          ) : null}
        </div>

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Generating recipes">
            <RecipeSkeleton />
            <RecipeSkeleton />
            <RecipeSkeleton />
          </div>
        ) : recipes.length > 0 ? (
          <div className="space-y-4">
            {recipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                saved={savedIds.has(recipe.id)}
                rating={ratedMap[recipe.id] || { stars: 0, tags: [] }}
                onSave={() => handleSave(recipe.id)}
                onAddToGrocery={() => handleAddToGrocery(recipe)}
                onRate={(stars, tag) => handleRate(recipe.id, stars, tag)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={ChefHat}
            title="Three recipes, one tap away"
            description="Choose your meal slot and pantry rules above. Every result includes texture notes, ingredient checks and nutrition per serving."
          />
        )}
      </section>

      {grocerySuccess ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2.5 rounded-full bg-inverse px-4 py-3 text-[13px] font-medium text-inverse-foreground md:bottom-8"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          {grocerySuccess}
        </div>
      ) : null}
    </div>
  );
}
