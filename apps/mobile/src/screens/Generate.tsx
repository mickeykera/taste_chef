import { useEffect, useMemo, useRef, useState } from 'react';
import type { MealSlot } from '@tastechef/shared';
import type { GenerateMeta, RecipeContext, Strictness } from '@tastechef/distilled-ai';
import { generateRecipes } from '@tastechef/distilled-ai';
import { newId, useStore, type RecipeRecord } from '../state';
import { generateLocalMethod, generateLocalRecipe } from '../localChef';
import { cancelLocalAi, isLocalAiSupported } from '../localChef/client';
import type { LocalAiProgress } from '../localChef/types';
import type { Screen } from '../components/BottomNav';
import { Button, Chip, Section, Stepper } from '../components/ui';
import {
  ArrowLeftIcon,
  BowlIcon,
  ChevronIcon,
  ClockIcon,
  FlameIcon,
  LeafIcon,
  MoonIcon,
  SparkIcon,
  SunIcon,
  SunriseIcon,
} from '../icons';

const SLOTS: Array<{ id: MealSlot; label: string; icon: typeof SunIcon }> = [
  { id: 'breakfast', label: 'Breakfast', icon: SunriseIcon },
  { id: 'lunch', label: 'Lunch', icon: SunIcon },
  { id: 'dinner', label: 'Dinner', icon: MoonIcon },
  { id: 'snack', label: 'Snack', icon: LeafIcon },
];

const GOAL_LABELS = {
  lose_weight: 'Lose weight',
  maintain: 'Maintain',
  build_muscle: 'Build muscle',
  eat_healthier: 'Eat healthier',
} as const;

const STRICTNESS: Array<{ id: Strictness; label: string }> = [
  { id: 'pantry_only', label: 'Pantry only' },
  { id: 'allow_1', label: '1 extra' },
  { id: 'allow_3', label: '3 extras' },
  { id: 'allow_5', label: '5 extras' },
  { id: 'any', label: 'Anything' },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** The card only needs the first sentence; the sheet shows the full rationale. */
function shortWhy(text: string): string {
  const match = text.match(/^[^.]*\./);
  return match?.[0] ?? text;
}

export function GenerateScreen({
  onOpenRecipe,
  onNavigate,
}: {
  onOpenRecipe: (record: RecipeRecord) => void;
  onNavigate: (screen: Screen) => void;
}) {
  const { state, setGenerated, updateGenerator } = useStore();
  const [mealSlot, setMealSlot] = useState<MealSlot>(state.generator.mealSlot);
  const [mood, setMood] = useState(state.generator.mood);
  const [maxTime, setMaxTime] = useState(state.generator.maxTime);
  const [servings, setServings] = useState(state.generator.servings);
  const [strictness, setStrictness] = useState<Strictness>(state.generator.strictness);
  const [meta, setMeta] = useState<GenerateMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiProgress, setAiProgress] = useState<LocalAiProgress | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiChars, setAiChars] = useState(0);
  const [aiOpen, setAiOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const aiRun = useRef(0);
  const aiAbort = useRef<AbortController | null>(null);

  const chooseSlot = (slot: MealSlot) => {
    setMealSlot(slot);
    updateGenerator({ mealSlot: slot });
  };

  const chooseTime = (value: number) => {
    setMaxTime(value);
    updateGenerator({ maxTime: value });
  };

  const chooseServings = (value: number) => {
    setServings(value);
    updateGenerator({ servings: value });
  };

  const chooseStrictness = (value: Strictness) => {
    setStrictness(value);
    updateGenerator({ strictness: value });
  };

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      aiRun.current += 1;
      aiAbort.current?.abort();
      cancelLocalAi();
    };
  }, []);

  const expiringCount = state.pantry.filter((item) => item.expiringSoon).length;
  const firstName = state.profile.name.trim().split(' ')[0];

  const context = useMemo<RecipeContext>(
    () => ({
      mealSlot,
      maxTimeMin: maxTime,
      servings,
      strictness,
      mood: mood.trim() || null,
      profile: {
        dietTypes: state.profile.dietTypes,
        customDiets: state.profile.customDiets,
        dietGoal: state.profile.dietGoal,
        calorieTarget: state.profile.calorieTarget,
        assumeStaples: state.profile.assumeStaples,
      },
      pantry: state.pantry.map((item) => ({
        ingredient: item.ingredient,
        quantity: item.quantity || null,
        unit: item.unit || null,
        expiringSoon: item.expiringSoon,
      })),
      taste: state.taste.map((item) => ({
        ingredient: item.ingredient,
        preference_type: item.preference_type,
        reason: item.reason,
        texture_words: item.texture_words,
        acceptable_when: item.acceptable_when,
        is_hard_constraint: item.is_hard_constraint,
      })),
    }),
    [
      mealSlot,
      maxTime,
      servings,
      strictness,
      mood,
      state.profile,
      state.pantry,
      state.taste,
    ],
  );

  const generate = () => {
    const runId = aiRun.current + 1;
    aiRun.current = runId;
    aiAbort.current?.abort();
    aiAbort.current = null;
    setAiOpen(false);
    setAiError(null);
    setAiProgress(null);
    setAiChars(0);
    setBusy(true);
    updateGenerator({ mood });
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const result = generateRecipes(context, { count: 3, tasteModel: state.tasteModel });
      const records: RecipeRecord[] = result.recipes.map((recipe) => ({
        id: newId(),
        recipe,
        generatedAt: result.meta.generatedAt,
      }));
      setGenerated(records);
      setMeta(result.meta);
      setBusy(false);

      const model = state.localAi;
      const base = result.recipes[0];
      if (model === 'off' || !isLocalAiSupported() || !base) return;

      const controller = new AbortController();
      aiAbort.current = controller;
      const common = {
        signal: controller.signal,
        onProgress: (progress: LocalAiProgress) => {
          if (aiRun.current !== runId) return;
          setAiOpen(true);
          setAiProgress(progress);
        },
        onToken: (token: string) => {
          if (aiRun.current !== runId) return;
          setAiChars((count) => count + token.length);
        },
      };

      const work: Promise<{ recipe: typeof base; kind: 'method' | 'recipe' }> =
        model === 'smollm-135m'
          ? generateLocalMethod(base, context, { model, ...common }).then(({ recipe }) => ({
              recipe,
              kind: 'method' as const,
            }))
          : generateLocalRecipe(context, { model, base, ...common }).then(({ recipe }) => ({
              recipe,
              kind: 'recipe' as const,
            }));

      void work
        .then(({ recipe, kind }) => {
          if (aiRun.current !== runId) return;
          if (kind === 'method') {
            const draft: RecipeRecord = {
              id: newId(),
              recipe,
              generatedAt: new Date().toISOString(),
            };
            setGenerated([records[0]!, draft, ...records.slice(1)]);
          } else {
            const record: RecipeRecord = {
              id: newId(),
              recipe,
              generatedAt: new Date().toISOString(),
            };
            setGenerated([record, ...records.filter((item) => item.recipe.title !== recipe.title)]);
          }
          setMeta((current) =>
            current
              ? {
                  ...current,
                  notes: [
                    kind === 'method'
                      ? `The on-device AI wrote a fresh method for “${recipe.title}”.`
                      : `The on-device AI wrote “${recipe.title}” from your kitchen.`,
                    ...current.notes,
                  ],
                }
              : current,
          );
          setAiProgress(null);
          setAiOpen(false);
        })
        .catch((error: unknown) => {
          if ((error as Error)?.name === 'AbortError' || aiRun.current !== runId) return;
          setAiProgress(null);
          setAiOpen(false);
          setAiError((error as Error)?.message ?? 'The local model could not finish.');
        })
        .finally(() => {
          if (aiRun.current === runId) aiAbort.current = null;
        });
    }, 380);
  };

  return (
    <div className="screen generate-screen">
      <header className="screen-head">
        <p className="eyebrow">
          {greeting()}
          {firstName ? `, ${firstName}` : ''}
        </p>
        <h1 className="display hero-title">
          What are we
          <br />
          <em>cooking today?</em>
        </h1>
      </header>

      <div className="card form-card">
        <div className="slot-grid" role="group" aria-label="Meal">
          {SLOTS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`slot ${mealSlot === id ? 'is-active' : ''}`}
              aria-pressed={mealSlot === id}
              onClick={() => chooseSlot(id)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <label className="field">
          <span className="field-label">What sounds good?</span>
          <input
            className="input"
            placeholder="cozy, spicy, something with rice…"
            value={mood}
            onChange={(event) => setMood(event.target.value)}
            onBlur={() => updateGenerator({ mood })}
            enterKeyHint="done"
          />
        </label>

        <div className="control-row">
          <div className="control-copy">
            <span className="field-label">Time to cook</span>
            <span className="control-value">{maxTime} min</span>
          </div>
          <input
            className="range"
            type="range"
            min={10}
            max={90}
            step={5}
            value={maxTime}
            aria-label="Maximum cooking time"
            onChange={(event) => chooseTime(Number(event.target.value))}
          />
        </div>

        <div className="control-row">
          <div className="control-copy">
            <span className="field-label">Servings</span>
            <span className="muted-small">scales every recipe</span>
          </div>
          <Stepper value={servings} onChange={chooseServings} min={1} max={8} label="people" />
        </div>

        <div className="goal-row">
          <div className="control-copy">
            <span className="field-label">Diet goal</span>
            <span className="goal-value">
              <LeafIcon size={15} /> {GOAL_LABELS[state.profile.dietGoal]}
            </span>
          </div>
          <button type="button" className="inline-link" onClick={() => onNavigate('profile')}>
            Edit
          </button>
        </div>

        <div className="strictness-block">
          <span className="field-label">How strict about missing ingredients?</span>
          <div className="chip-row">
            {STRICTNESS.map((option) => (
              <Chip
                key={option.id}
                active={strictness === option.id}
                onClick={() => chooseStrictness(option.id)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </div>

        <Button className="full-width generate-btn" onClick={generate} disabled={busy}>
          <SparkIcon size={19} />
          {busy ? 'Building your menu…' : 'Build my menu'}
        </Button>

        <p className="pantry-summary">
          <LeafIcon size={14} />
          Cooking from {state.pantry.length} pantry item{state.pantry.length === 1 ? '' : 's'}
          {expiringCount > 0 ? ` · ${expiringCount} expiring soon` : ''}
          <button type="button" className="inline-link" onClick={() => onNavigate('pantry')}>
            Edit
          </button>
        </p>
      </div>

      {busy && (
        <div className="thinking" aria-live="polite">
          <span className="thinking-dot" />
          <span className="thinking-dot" />
          <span className="thinking-dot" />
          <p>Reading your pantry, diet and texture rules…</p>
        </div>
      )}

      {!busy && (aiOpen || aiError) && (
        <div className={`ai-status ${aiError ? 'is-error' : ''}`} aria-live="polite">
          <div className="ai-status-head">
            <span className="ai-status-icon"><SparkIcon size={18} /></span>
            <div>
              <strong>
                {aiError
                  ? 'The local AI could not finish'
                  : (aiProgress?.message ?? 'Preparing the local AI…')}
              </strong>
              <p>
                {aiError
                  ? `${aiError} Your library recipes are ready below.`
                  : aiProgress?.stage === 'writing'
                    ? `${
                        state.localAi === 'smollm-135m'
                          ? 'Writing a fresh method on this device'
                          : 'Writing a whole recipe on this device'
                      }${aiChars > 0 ? ` · ${aiChars} characters` : ''}. The menu below is already usable.`
                    : 'The menu below is already usable while the model loads.'}
              </p>
            </div>
          </div>
          {!aiError && aiProgress?.percent !== null && aiProgress?.percent !== undefined && (
            <div className="ai-progress" aria-label={`Model progress ${aiProgress.percent}%`}>
              <span style={{ width: `${aiProgress.percent}%` }} />
            </div>
          )}
          {aiError && (
            <button type="button" className="inline-link" onClick={generate}>
              Try the local AI again
            </button>
          )}
        </div>
      )}

      {!busy && state.generated.length > 0 && (
        <Section
          title="Your shortlist"
          className="results"
          action={
            <button type="button" className="inline-link" onClick={generate}>
              Refresh
            </button>
          }
        >
          {meta && meta.notes.length > 0 && (
            <div className="engine-note">
              <SparkIcon size={17} />
              <p>{meta.notes[0]}</p>
            </div>
          )}
          <div className="recipe-list">
            {state.generated.map((record, index) => {
              const recipe = record.recipe;
              const total = recipe.prep_time_min + recipe.cook_time_min;
              const missing = recipe.ingredients.filter((item) => item.in_pantry === false).length;
              return (
                <button
                  key={record.id}
                  type="button"
                  className={`recipe-card accent-${index % 3}`}
                  onClick={() => onOpenRecipe(record)}
                >
                  <div className="recipe-card-top">
                    <span className="recipe-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="recipe-cuisine">
                      {recipe.cuisine} · {recipe.meal_slot}
                    </span>
                    {recipe.engine === 'local-llm-v1' && (
                      <span className="ai-badge">
                        {recipe.ai_kind === 'method' ? 'AI method' : 'On-device AI'}
                      </span>
                    )}
                  </div>
                  <h3 className="display recipe-title">{recipe.title}</h3>
                  <p className="recipe-why">{shortWhy(recipe.why_it_fits)}</p>
                  <div className="recipe-meta">
                    <span><ClockIcon size={14} /> {total} min</span>
                    <span><FlameIcon size={14} /> {recipe.nutrition_per_serving.calories} kcal</span>
                    <span><BowlIcon size={14} /> {recipe.nutrition_per_serving.protein_g}g protein</span>
                    {missing > 0 && <span className="need-badge">{missing} missing</span>}
                  </div>
                  <span className="recipe-open">
                    Open recipe <ChevronIcon size={16} />
                  </span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      {!busy && state.generated.length === 0 && (
        <div className="empty menu-empty">
          <div className="empty-icon"><BowlIcon size={34} /></div>
          <h3>A shortlist, made for your kitchen</h3>
          <p>
            Three recipes will appear here — built from your pantry, diet, time limit and the
            textures you actually enjoy.
          </p>
          <button type="button" className="inline-link" onClick={() => onNavigate('taste')}>
            Add a texture rule first <ArrowLeftIcon size={14} className="flip" />
          </button>
        </div>
      )}
    </div>
  );
}
