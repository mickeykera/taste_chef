'use client';

import { Bookmark, Check, CheckCircle2, CirclePlus, Clock3, ShoppingBasket, Star, Users, Waves } from 'lucide-react';
import type { GeneratedRecipe } from '@tastechef/shared';
import { Button } from '@/components/ui/button';
import { Chip, StaticChip } from '@/components/ui/chip';
import { cn } from '@/lib/cn';

export interface RecipeRatingState {
  stars: number;
  tags: string[];
}

const RATING_TAGS = [
  'too_mushy',
  'too_bland',
  'too_spicy',
  'loved_the_sauce',
  'too_much_effort',
  'perfect_texture',
  'great_flavor',
  'would_make_again',
];

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function humanizeTag(tag: string) {
  return tag.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export function RecipeCard({
  recipe,
  saved,
  rating,
  onSave,
  onAddToGrocery,
  onRate,
}: {
  recipe: GeneratedRecipe;
  saved: boolean;
  rating: RecipeRatingState;
  onSave: () => void;
  onAddToGrocery: () => void;
  onRate: (stars: number, tag?: string) => void;
}) {
  const totalTime = recipe.prep_time_min + recipe.cook_time_min;
  const missing = recipe.ingredients.filter((ingredient) => !ingredient.in_pantry);
  const nutrition = recipe.nutrition_per_serving;

  return (
    <article className="min-w-0 rounded-lg border border-hairline bg-card">
      <div className="flex flex-col gap-5 p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StaticChip>{titleCase(recipe.meal_slot)}</StaticChip>
              {recipe.allergen_validated ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Allergens checked
                </span>
              ) : null}
            </div>
            <h3 className="mt-3 text-[21px] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[24px]">
              {recipe.title}
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                {totalTime} min
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {recipe.servings} servings
              </span>
              <span>
                {recipe.ingredients.length - missing.length} of {recipe.ingredients.length} in pantry
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant={saved ? 'surface' : 'secondary'}
              size="sm"
              onClick={onSave}
              disabled={saved}
              aria-label={saved ? `${recipe.title} is saved` : `Save ${recipe.title}`}
            >
              {saved ? <Check className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
              {saved ? 'Saved' : 'Save'}
            </Button>
            <Button variant="ghost" size="sm" onClick={onAddToGrocery}>
              <ShoppingBasket className="h-4 w-4" aria-hidden="true" />
              {missing.length === 0 ? 'In pantry' : `Add ${missing.length} missing`}
            </Button>
          </div>
        </div>

        <div className="rounded-lg bg-surface px-4 py-3.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Why this fits you
          </p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-body">{recipe.why_it_fits}</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="min-w-0 space-y-6">
            <section aria-label="Ingredients">
              <h4 className="field-label mb-3">Ingredients</h4>
              <ul className="grid gap-2 sm:grid-cols-2">
                {recipe.ingredients.map((ingredient, index) => (
                  <li
                    key={`${ingredient.name}-${index}`}
                    className={cn(
                      'flex min-w-0 items-center gap-2.5 rounded-lg border px-3 py-2.5',
                      ingredient.in_pantry
                        ? 'border-hairline bg-background'
                        : 'border-dashed border-hairline bg-card',
                    )}
                  >
                    <span
                      className={cn(
                        'grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                        ingredient.in_pantry
                          ? 'border-hairline bg-surface text-foreground'
                          : 'border-hairline text-muted-foreground',
                      )}
                      aria-hidden="true"
                    >
                      {ingredient.in_pantry ? (
                        <Check className="h-3 w-3" strokeWidth={2.4} />
                      ) : (
                        <CirclePlus className="h-3 w-3" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                      {ingredient.quantity ? `${ingredient.quantity} ` : ''}
                      {ingredient.unit ? `${ingredient.unit} ` : ''}
                      {ingredient.name}
                    </span>
                    <span className="sr-only">
                      {ingredient.in_pantry ? 'In pantry' : 'Missing'}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11.5px] text-muted-foreground">
                {missing.length === 0
                  ? 'Everything needed is already in your pantry.'
                  : `${missing.length} missing: ${missing.map((item) => item.name).join(', ')}.`}
              </p>
            </section>

            <section aria-label="Instructions">
              <h4 className="field-label mb-3">Method</h4>
              <ol className="space-y-3">
                {recipe.steps.map((step) => (
                  <li key={step.order} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold tabular-nums text-muted-foreground">
                      {step.order}
                    </span>
                    <p className="text-[13.5px] leading-relaxed text-body">
                      {step.instruction}
                      {step.duration_min ? (
                        <span className="ml-1.5 text-[11.5px] text-muted-foreground">
                          {step.duration_min} min
                        </span>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ol>
            </section>

            {recipe.substitutions.length > 0 ? (
              <section aria-label="Substitutions">
                <h4 className="field-label mb-2">Swaps</h4>
                <ul className="space-y-1.5">
                  {recipe.substitutions.map((substitution, index) => (
                    <li key={index} className="text-[12.5px] leading-relaxed text-body">
                      <span className="font-medium text-foreground">{substitution.original}</span>
                      <span aria-hidden="true"> → </span>
                      <span className="font-medium text-foreground">{substitution.replacement}</span>
                      <span className="text-muted-foreground"> — {substitution.tradeoff}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <div className="min-w-0 space-y-4">
            <section className="rounded-lg border border-hairline px-4 py-3.5" aria-label="Texture notes">
              <h4 className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <Waves className="h-3.5 w-3.5" aria-hidden="true" />
                Texture notes
              </h4>
              <p className="mt-2 text-[13px] leading-relaxed text-body">{recipe.texture_notes}</p>
            </section>

            {nutrition ? (
              <section aria-label="Nutrition per serving">
                <h4 className="field-label mb-2">Per serving</h4>
                <div className="hairline-grid grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2">
                  <div className="px-3 py-3">
                    <span className="block text-[18px] font-medium tabular-nums leading-none text-foreground">
                      {nutrition.calories}
                    </span>
                    <span className="mt-1 block text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
                      kcal
                    </span>
                  </div>
                  <div className="px-3 py-3">
                    <span className="block text-[18px] font-medium tabular-nums leading-none text-foreground">
                      {nutrition.protein_g}g
                    </span>
                    <span className="mt-1 block text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
                      Protein
                    </span>
                  </div>
                  <div className="px-3 py-3">
                    <span className="block text-[18px] font-medium tabular-nums leading-none text-foreground">
                      {nutrition.carbs_g}g
                    </span>
                    <span className="mt-1 block text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
                      Carbs
                    </span>
                  </div>
                  <div className="px-3 py-3">
                    <span className="block text-[18px] font-medium tabular-nums leading-none text-foreground">
                      {nutrition.fat_g}g
                    </span>
                    <span className="mt-1 block text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
                      Fat
                    </span>
                  </div>
                </div>
              </section>
            ) : null}

            <section aria-label="Rate this recipe" className="rounded-lg border border-hairline px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  How was it?
                </h4>
                <div className="flex items-center gap-0.5" role="group" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= rating.stars;
                    return (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} out of 5`}
                        aria-pressed={active}
                        onClick={() => onRate(star)}
                        className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface"
                      >
                        <Star
                          className={cn('h-4 w-4', active ? 'text-primary' : 'text-hairline')}
                          fill={active ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {RATING_TAGS.map((tag) => (
                  <Chip
                    key={tag}
                    selected={rating.tags.includes(tag)}
                    onClick={() => onRate(rating.stars, tag)}
                    className="min-h-7 px-2.5 py-1 text-[11px]"
                  >
                    {humanizeTag(tag)}
                  </Chip>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </article>
  );
}
