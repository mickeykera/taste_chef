import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { DietGoal, DietType, GroceryItem, MealSlot, DietGuidance } from '@tastechef/shared';
import { DietGuidanceSchema } from '@tastechef/shared';
import type { LocalAiModelId } from './localChef/types';
import type {
  DistilledRecipe,
  Strictness,
  TasteModel,
  TasteRule,
} from '@tastechef/distilled-ai';
import {
  createTasteModel,
  learnFromRating,
  learnedPreferencesFromRating,
} from '@tastechef/distilled-ai';

export const STORAGE_KEY = 'tastechef.mobile.v1';
export const STORAGE_BACKUP_KEY = 'tastechef.mobile.v1.backup';

export type PreferenceType = 'like' | 'dislike' | 'allergy';
export type ThemePreference = 'light' | 'dark' | 'system';
export type MobileScreen = 'generate' | 'pantry' | 'taste' | 'saved' | 'profile';

export interface GeneratorPreferences {
  mealSlot: MealSlot;
  mood: string;
  maxTime: number;
  servings: number;
  strictness: Strictness;
}

export interface MobilePantryItem {
  id: string;
  ingredient: string;
  quantity: string;
  unit: string;
  expiringSoon: boolean;
}

export interface MobileTasteItem {
  id: string;
  ingredient: string;
  preference_type: PreferenceType;
  reason: 'texture' | 'flavor' | 'other';
  texture_words: string[];
  acceptable_when: string[];
  is_hard_constraint: boolean;
  source: 'manual' | 'feedback';
}

export interface RecipeRecord {
  id: string;
  recipe: DistilledRecipe;
  generatedAt: string;
}

export interface SavedRecipe extends RecipeRecord {
  savedAt: string;
}

export interface RatingRecord {
  stars: number;
  tags: string[];
  ratedAt: string;
}

export interface MobileGroceryItem extends GroceryItem {
  id: string;
}

export interface MobileProfile {
  name: string;
  dietTypes: DietType[];
  customDiets: DietGuidance[];
  dietGoal: DietGoal;
  calorieTarget: number | null;
  assumeStaples: boolean;
}

export interface MobileState {
  version: 2;
  onboarded: boolean;
  appearance: ThemePreference;
  localAi: LocalAiModelId;
  lastScreen: MobileScreen;
  generator: GeneratorPreferences;
  profile: MobileProfile;
  pantry: MobilePantryItem[];
  taste: MobileTasteItem[];
  generated: RecipeRecord[];
  saved: SavedRecipe[];
  ratings: Record<string, RatingRecord>;
  tasteModel: TasteModel;
  grocery: MobileGroceryItem[];
}

const SCREENS: MobileScreen[] = ['generate', 'pantry', 'taste', 'saved', 'profile'];
const LOCAL_AI_MODELS: LocalAiModelId[] = ['off', 'minilm-l6'];
const LEGACY_LOCAL_AI: Record<string, LocalAiModelId> = {
  'smollm-135m': 'minilm-l6',
  'smollm-360m': 'minilm-l6',
};
const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const STRICTNESS_LEVELS: Strictness[] = [
  'pantry_only',
  'allow_1',
  'allow_3',
  'allow_5',
  'any',
];

function defaultMealSlot(): MealSlot {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

const DEFAULT_PANTRY: MobilePantryItem[] = [
  { id: 'seed-eggs', ingredient: 'eggs', quantity: '6', unit: 'piece', expiringSoon: false },
  { id: 'seed-garlic', ingredient: 'garlic', quantity: '1', unit: 'head', expiringSoon: false },
  { id: 'seed-onion', ingredient: 'onion', quantity: '2', unit: 'piece', expiringSoon: false },
  { id: 'seed-tomatoes', ingredient: 'canned tomatoes', quantity: '1', unit: 'can', expiringSoon: false },
  { id: 'seed-rice', ingredient: 'white rice', quantity: '1', unit: 'cup', expiringSoon: false },
  { id: 'seed-spinach', ingredient: 'spinach', quantity: '1', unit: 'bag', expiringSoon: true },
];

export function createDefaultState(): MobileState {
  return {
    version: 2,
    onboarded: false,
    appearance: 'light',
    localAi: 'minilm-l6',
    lastScreen: 'generate',
    generator: {
      mealSlot: defaultMealSlot(),
      mood: '',
      maxTime: 30,
      servings: 2,
      strictness: 'allow_3',
    },
    profile: {
      name: '',
      dietTypes: ['omnivore'],
      customDiets: [],
      dietGoal: 'eat_healthier',
      calorieTarget: null,
      assumeStaples: true,
    },
    pantry: DEFAULT_PANTRY,
    taste: [],
    generated: [],
    saved: [],
    ratings: {},
    tasteModel: createTasteModel(),
    grocery: [],
  };
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeCustomDiets(value: unknown): DietGuidance[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const diets: DietGuidance[] = [];
  for (const item of value) {
    const parsed = DietGuidanceSchema.safeParse(item);
    if (!parsed.success) continue;
    const key = parsed.data.slug || parsed.data.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    diets.push(parsed.data);
    if (diets.length >= 12) break;
  }
  return diets;
}

type StoredState = Omit<Partial<MobileState>, 'version'> & { version?: number };

function hydrateState(parsed: StoredState): MobileState {
  const base = createDefaultState();
  const generator = (parsed.generator ?? {}) as Partial<GeneratorPreferences>;
  const appearance: ThemePreference =
    parsed.appearance === 'dark' || parsed.appearance === 'system' || parsed.appearance === 'light'
      ? parsed.appearance
      : base.appearance;
  const lastScreen: MobileScreen =
    typeof parsed.lastScreen === 'string' && SCREENS.includes(parsed.lastScreen as MobileScreen)
      ? (parsed.lastScreen as MobileScreen)
      : base.lastScreen;
  const mealSlot: MealSlot =
    typeof generator.mealSlot === 'string' && MEAL_SLOTS.includes(generator.mealSlot as MealSlot)
      ? (generator.mealSlot as MealSlot)
      : base.generator.mealSlot;
  const strictness: Strictness =
    typeof generator.strictness === 'string' &&
    STRICTNESS_LEVELS.includes(generator.strictness as Strictness)
      ? (generator.strictness as Strictness)
      : base.generator.strictness;
  const parsedProfile = (parsed.profile ?? {}) as Partial<MobileProfile>;
  const storedLocalAi = parsed.localAi as string | undefined;
  const localAi: LocalAiModelId = LOCAL_AI_MODELS.includes(storedLocalAi as LocalAiModelId)
    ? (storedLocalAi as LocalAiModelId)
    : (storedLocalAi ? LEGACY_LOCAL_AI[storedLocalAi] : undefined) ?? base.localAi;

  return {
    ...base,
    ...parsed,
    version: 2,
    onboarded: Boolean(parsed.onboarded),
    appearance,
    localAi,
    lastScreen,
    generator: {
      mealSlot,
      mood: typeof generator.mood === 'string' ? generator.mood : '',
      maxTime: clampInt(generator.maxTime, 10, 90, base.generator.maxTime),
      servings: clampInt(generator.servings, 1, 8, base.generator.servings),
      strictness,
    },
    profile: {
      ...base.profile,
      ...parsedProfile,
      dietTypes:
        Array.isArray(parsedProfile.dietTypes) && parsedProfile.dietTypes.length > 0
          ? parsedProfile.dietTypes
          : base.profile.dietTypes,
      customDiets: normalizeCustomDiets(parsedProfile.customDiets),
    },
    pantry: Array.isArray(parsed.pantry) ? parsed.pantry : base.pantry,
    taste: Array.isArray(parsed.taste) ? parsed.taste : [],
    generated: Array.isArray(parsed.generated) ? parsed.generated : [],
    saved: Array.isArray(parsed.saved) ? parsed.saved : [],
    ratings: parsed.ratings ?? {},
    tasteModel: parsed.tasteModel ?? createTasteModel(),
    grocery: Array.isArray(parsed.grocery) ? parsed.grocery : [],
  };
}

/** Reads a stored snapshot, accepting both the current schema and v1 saves. */
function readState(key: string): MobileState | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredState;
    if (parsed.version !== 1 && parsed.version !== 2) return null;
    return hydrateState(parsed);
  } catch {
    return null;
  }
}

function loadState(): MobileState {
  if (typeof window === 'undefined') return createDefaultState();
  // The backup keeps the last good snapshot, so a corrupt save can never wipe
  // onboarding answers, pantry items or learned taste rules.
  return readState(STORAGE_KEY) ?? readState(STORAGE_BACKUP_KEY) ?? createDefaultState();
}

/**
 * Parses any TasteChef snapshot (local, imported JSON, or a cloud row).
 * Returns null when the payload is not a compatible save file.
 */
export function parseState(raw: unknown): MobileState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as StoredState;
  if (parsed.version !== 1 && parsed.version !== 2) return null;
  try {
    return hydrateState(parsed);
  } catch {
    return null;
  }
}

function mergeById<T extends { id: string }>(local: T[], remote: T[]): T[] {
  const merged = new Map<string, T>();
  for (const item of remote) merged.set(item.id, item);
  for (const item of local) merged.set(item.id, item);
  return [...merged.values()];
}

function mergePantry(
  local: MobilePantryItem[],
  remote: MobilePantryItem[],
): MobilePantryItem[] {
  const merged = new Map<string, MobilePantryItem>();
  for (const item of remote) merged.set(item.ingredient.trim().toLowerCase(), item);
  for (const item of local) merged.set(item.ingredient.trim().toLowerCase(), item);
  return [...merged.values()];
}

function mergeTaste(local: MobileTasteItem[], remote: MobileTasteItem[]): MobileTasteItem[] {
  const merged = new Map<string, MobileTasteItem>();
  const key = (item: MobileTasteItem) =>
    `${item.ingredient.trim().toLowerCase()}::${item.preference_type}`;
  for (const item of remote) merged.set(key(item), item);
  for (const item of local) merged.set(key(item), item);
  return [...merged.values()];
}

function mergeGrocery(
  local: MobileGroceryItem[],
  remote: MobileGroceryItem[],
): MobileGroceryItem[] {
  const merged = new Map<string, MobileGroceryItem>();
  for (const item of remote) merged.set(item.ingredient.trim().toLowerCase(), item);
  for (const item of local) merged.set(item.ingredient.trim().toLowerCase(), item);
  return [...merged.values()];
}

/**
 * Combines this device's save with the cloud save when an account signs in.
 * A fresh device takes the cloud state; a used device keeps its own choices and
 * folds in anything the cloud has that it does not.
 */
export function mergeStates(local: MobileState, remote: MobileState): MobileState {
  if (!local.onboarded) {
    return {
      ...remote,
      appearance: local.appearance,
      lastScreen: local.lastScreen,
    };
  }

  const mergedCustomDiets = new Map<string, DietGuidance>();
  for (const diet of remote.profile.customDiets) mergedCustomDiets.set(diet.slug, diet);
  for (const diet of local.profile.customDiets) mergedCustomDiets.set(diet.slug, diet);

  return {
    ...local,
    onboarded: local.onboarded || remote.onboarded,
    profile: {
      ...remote.profile,
      ...local.profile,
      name: local.profile.name.trim() || remote.profile.name,
      dietTypes:
        local.profile.dietTypes.length > 0 ? local.profile.dietTypes : remote.profile.dietTypes,
      customDiets: [...mergedCustomDiets.values()].slice(-12),
      calorieTarget: local.profile.calorieTarget ?? remote.profile.calorieTarget,
    },
    pantry: mergePantry(local.pantry, remote.pantry),
    taste: mergeTaste(local.taste, remote.taste),
    generated: mergeById(local.generated, remote.generated),
    saved: mergeById(local.saved, remote.saved),
    ratings: { ...remote.ratings, ...local.ratings },
    tasteModel:
      local.tasteModel.signals >= remote.tasteModel.signals
        ? local.tasteModel
        : remote.tasteModel,
    grocery: mergeGrocery(local.grocery, remote.grocery),
    appearance: local.appearance,
    localAi: local.localAi,
    lastScreen: local.lastScreen,
    generator: local.generator,
  };
}

interface Store {
  state: MobileState;
  replaceState: (next: MobileState) => void;
  updateProfile: (patch: Partial<MobileProfile>) => void;
  updateGenerator: (patch: Partial<GeneratorPreferences>) => void;
  setAppearance: (appearance: ThemePreference) => void;
  setLocalAi: (model: LocalAiModelId) => void;
  setLastScreen: (screen: MobileScreen) => void;
  completeOnboarding: () => void;
  addPantry: (input: Omit<MobilePantryItem, 'id'>) => void;
  removePantry: (id: string) => void;
  toggleExpiring: (id: string) => void;
  addTaste: (input: Omit<MobileTasteItem, 'id' | 'source'>) => void;
  removeTaste: (id: string) => void;
  setGenerated: (records: RecipeRecord[]) => void;
  toggleSaved: (record: RecipeRecord) => void;
  rate: (record: RecipeRecord, stars: number, tags: string[]) => void;
  addGrocery: (items: Array<Pick<MobileGroceryItem, 'ingredient' | 'quantity' | 'unit'>>) => void;
  toggleGrocery: (id: string) => void;
  removeGrocery: (id: string) => void;
  clearChecked: () => void;
  reset: () => void;
}

const StoreContext = createContext<Store | null>(null);

function mergeLearnedRules(existing: MobileTasteItem[], learned: TasteRule[]): MobileTasteItem[] {
  const next = [...existing];

  for (const rule of learned) {
    const index = next.findIndex(
      (item) =>
        item.ingredient.toLowerCase() === rule.ingredient.toLowerCase() &&
        item.preference_type === rule.preference_type,
    );

    if (index >= 0) {
      const current = next[index]!;
      next[index] = {
        ...current,
        texture_words: [...new Set([...current.texture_words, ...(rule.texture_words ?? [])])],
        acceptable_when: [...new Set([...current.acceptable_when, ...(rule.acceptable_when ?? [])])],
        source: 'feedback',
      };
      continue;
    }

    if (next.some((item) => item.preference_type === 'allergy' && item.ingredient.toLowerCase() === rule.ingredient.toLowerCase())) {
      continue;
    }

    next.push({
      id: newId(),
      ingredient: rule.ingredient,
      preference_type: rule.preference_type === 'like' ? 'like' : 'dislike',
      reason: (rule.reason as MobileTasteItem['reason']) ?? 'flavor',
      texture_words: rule.texture_words ?? [],
      acceptable_when: rule.acceptable_when ?? [],
      is_hard_constraint: Boolean(rule.is_hard_constraint),
      source: 'feedback',
    });
  }

  return next;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MobileState>(loadState);

  useEffect(() => {
    const serialised = JSON.stringify(state);
    try {
      window.localStorage.setItem(STORAGE_KEY, serialised);
      window.localStorage.setItem(STORAGE_BACKUP_KEY, serialised);
    } catch {
      // Storage can be unavailable in private mode; the app still works.
    }
  }, [state]);

  const updateProfile = useCallback((patch: Partial<MobileProfile>) => {
    setState((current) => ({ ...current, profile: { ...current.profile, ...patch } }));
  }, []);

  const replaceState = useCallback((next: MobileState) => {
    setState(parseState(next) ?? createDefaultState());
  }, []);

  const updateGenerator = useCallback((patch: Partial<GeneratorPreferences>) => {
    setState((current) => ({
      ...current,
      generator: { ...current.generator, ...patch },
    }));
  }, []);

  const setAppearance = useCallback((appearance: ThemePreference) => {
    setState((current) => ({ ...current, appearance }));
  }, []);

  const setLocalAi = useCallback((localAi: LocalAiModelId) => {
    setState((current) => (current.localAi === localAi ? current : { ...current, localAi }));
  }, []);

  const setLastScreen = useCallback((lastScreen: MobileScreen) => {
    setState((current) => (current.lastScreen === lastScreen ? current : { ...current, lastScreen }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setState((current) => ({ ...current, onboarded: true }));
  }, []);

  const addPantry = useCallback((input: Omit<MobilePantryItem, 'id'>) => {
    setState((current) => {
      const ingredient = input.ingredient.trim();
      if (!ingredient) return current;
      const existing = current.pantry.find(
        (item) => item.ingredient.toLowerCase() === ingredient.toLowerCase(),
      );
      if (existing) {
        return {
          ...current,
          pantry: current.pantry.map((item) =>
            item.id === existing.id
              ? { ...item, quantity: input.quantity || item.quantity, expiringSoon: item.expiringSoon || input.expiringSoon }
              : item,
          ),
        };
      }
      return {
        ...current,
        pantry: [...current.pantry, { ...input, ingredient, id: newId() }],
      };
    });
  }, []);

  const removePantry = useCallback((id: string) => {
    setState((current) => ({ ...current, pantry: current.pantry.filter((item) => item.id !== id) }));
  }, []);

  const toggleExpiring = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      pantry: current.pantry.map((item) =>
        item.id === id ? { ...item, expiringSoon: !item.expiringSoon } : item,
      ),
    }));
  }, []);

  const addTaste = useCallback((input: Omit<MobileTasteItem, 'id' | 'source'>) => {
    setState((current) => {
      const ingredient = input.ingredient.trim();
      if (!ingredient) return current;
      const filtered = current.taste.filter(
        (item) =>
          !(
            item.ingredient.toLowerCase() === ingredient.toLowerCase() &&
            item.preference_type === input.preference_type
          ),
      );
      return {
        ...current,
        taste: [...filtered, { ...input, ingredient, id: newId(), source: 'manual' }],
      };
    });
  }, []);

  const removeTaste = useCallback((id: string) => {
    setState((current) => ({ ...current, taste: current.taste.filter((item) => item.id !== id) }));
  }, []);

  const setGenerated = useCallback((records: RecipeRecord[]) => {
    setState((current) => ({ ...current, generated: records }));
  }, []);

  const toggleSaved = useCallback((record: RecipeRecord) => {
    setState((current) => {
      const exists = current.saved.some((item) => item.id === record.id);
      if (exists) {
        return { ...current, saved: current.saved.filter((item) => item.id !== record.id) };
      }
      return {
        ...current,
        saved: [{ ...record, savedAt: new Date().toISOString() }, ...current.saved],
      };
    });
  }, []);

  const rate = useCallback((record: RecipeRecord, stars: number, tags: string[]) => {
    setState((current) => {
      const model = learnFromRating(current.tasteModel, record.recipe, stars, tags);
      const learned = learnedPreferencesFromRating(record.recipe, stars, tags);
      const taste = mergeLearnedRules(current.taste, learned);

      return {
        ...current,
        tasteModel: model,
        taste,
        ratings: {
          ...current.ratings,
          [record.id]: { stars, tags, ratedAt: new Date().toISOString() },
        },
      };
    });
  }, []);

  const addGrocery = useCallback(
    (items: Array<Pick<MobileGroceryItem, 'ingredient' | 'quantity' | 'unit'>>) => {
      setState((current) => {
        const next = [...current.grocery];
        for (const item of items) {
          const ingredient = item.ingredient.trim();
          if (!ingredient) continue;
          const existing = next.find(
            (entry) => entry.ingredient.toLowerCase() === ingredient.toLowerCase() && !entry.checked,
          );
          if (existing) continue;
          next.push({
            id: newId(),
            ingredient,
            quantity: item.quantity ?? null,
            unit: item.unit ?? null,
            checked: false,
          });
        }
        return { ...current, grocery: next };
      });
    },
    [],
  );

  const toggleGrocery = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      grocery: current.grocery.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      ),
    }));
  }, []);

  const removeGrocery = useCallback((id: string) => {
    setState((current) => ({ ...current, grocery: current.grocery.filter((item) => item.id !== id) }));
  }, []);

  const clearChecked = useCallback(() => {
    setState((current) => ({ ...current, grocery: current.grocery.filter((item) => !item.checked) }));
  }, []);

  const reset = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(STORAGE_BACKUP_KEY);
    } catch {
      // ignore
    }
    // Appearance and the model choice are device preferences, not user content.
    setState((current) => ({
      ...createDefaultState(),
      appearance: current.appearance,
      localAi: current.localAi,
    }));
  }, []);

  const value = useMemo<Store>(
    () => ({
      state,
      replaceState,
      updateProfile,
      updateGenerator,
      setAppearance,
      setLocalAi,
      setLastScreen,
      completeOnboarding,
      addPantry,
      removePantry,
      toggleExpiring,
      addTaste,
      removeTaste,
      setGenerated,
      toggleSaved,
      rate,
      addGrocery,
      toggleGrocery,
      removeGrocery,
      clearChecked,
      reset,
    }),
    [
      state,
      replaceState,
      updateProfile,
      updateGenerator,
      setAppearance,
      setLocalAi,
      setLastScreen,
      completeOnboarding,
      addPantry,
      removePantry,
      toggleExpiring,
      addTaste,
      removeTaste,
      setGenerated,
      toggleSaved,
      rate,
      addGrocery,
      toggleGrocery,
      removeGrocery,
      clearChecked,
      reset,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
