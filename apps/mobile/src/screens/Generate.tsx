import { useEffect, useMemo, useRef, useState } from 'react';
import type { MealSlot } from '@tastechef/shared';
import type { GenerateMeta, RecipeContext, Strictness } from '@tastechef/distilled-ai';
import { generateRecipes } from '@tastechef/distilled-ai';
import { newId, useStore, type RecipeRecord } from '../state';
import { useLocalChef } from '../localChef/LocalChefProvider';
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
  const localChef = useLocalChef();
  const [mealSlot, setMealSlot] = useState<MealSlot>(state.generator.mealSlot);
  const [mood, setMood] = useState(state.generator.mood);
  const [maxTime, setMaxTime] = useState(state.generator.maxTime);
  const [servings, setServings] = useState(state.generator.servings);
  const [strictness, setStrictness] = useState<Strictness>(state.generator.strictness);
  const [meta, setMeta] = useState<GenerateMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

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

  // Only the cosmetic "building your menu" timer belongs to this screen.
  // The on-device model runs in LocalChefProvider, so navigating away no longer
  // terminates a load that is already in progress.
  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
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
    setBusy(true);
    updateGenerator({ mood });
    if (timer.current) window.clearTimeout(timer.current);

    const result = generateRecipes(context, { count: 3, tasteModel: state.tasteModel });
    const records: RecipeRecord[] = result.recipes.map((recipe) => ({
      id: newId(),
      recipe,
      generatedAt: result.meta.generatedAt,
    }));
    setGenerated(records);
    setMeta(result.meta);

    // The delay only drives the "building your menu" animation; the library
    // menu and the model run start immediately so navigating away cannot
    // strand the request.
    timer.current = window.setTimeout(() => setBusy(false), 380);

    const model = state.localAi;
    const base = result.recipes[0];
    if (model === 'off' || !base) {
      localChef.reset();
      return;
    }

    localChef.start({ model, context, base, records });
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

      {!busy && (localChef.running || localChef.error) && (
        <div className={`ai-status ${localChef.error ? 'is-error' : ''}`} aria-live="polite">
          <div className="ai-status-head">
            <span className="ai-status-icon"><SparkIcon size={18} /></span>
            <div>
              <strong>
                {localChef.error
                  ? 'The local AI could not finish'
                  : (localChef.progress?.message ?? 'Preparing the local AI…')}
              </strong>
              <p>
                {localChef.error
                  ? `${localChef.error} Your library recipes are ready below.`
                  : localChef.progress?.stage === 'writing'
                    ? `${
                        state.localAi === 'smollm-135m'
                          ? 'Writing a fresh method on this device'
                          : 'Writing a whole recipe on this device'
                      }${
                        localChef.chars > 0 ? ` · ${localChef.chars} characters` : ''
                      }. The menu below is already usable.`
                    : 'The menu below is already usable while the model loads.'}
              </p>
            </div>
          </div>
          {!localChef.error &&
            localChef.progress?.percent !== null &&
            localChef.progress?.percent !== undefined && (
              <div
                className="ai-progress"
                aria-label={`Model progress ${localChef.progress.percent}%`}
              >
                <span style={{ width: `${localChef.progress.percent}%` }} />
              </div>
            )}
          {localChef.error && (
            <button type="button" className="inline-link" onClick={localChef.retry}>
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
          {(localChef.note || (meta && meta.notes.length > 0)) && (
            <div className="engine-note">
              <SparkIcon size={17} />
              <p>{localChef.note ?? meta?.notes[0]}</p>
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
