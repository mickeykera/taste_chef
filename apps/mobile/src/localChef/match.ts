import type { RecipeContext } from '@tastechef/distilled-ai';

/**
 * A compact description of the user's kitchen. The embedder compares this with
 * the precomputed recipe vectors so a "cosy and spicy" dinner in 30 minutes
 * ranks spicy, quick dishes above bakes and desserts. Pantry, diet and taste
 * words are included because they are the strongest signal in the local model.
 */
export function buildMatchQuery(context: RecipeContext): string {
  const pantry = (context.pantry ?? [])
    .map((item) => item.ingredient)
    .filter(Boolean)
    .slice(0, 18);
  const diets = [
    ...(context.profile.dietTypes ?? [])
      .filter((diet) => diet !== 'omnivore')
      .map((diet) => diet.replace(/_/g, ' ')),
    ...(context.profile.customDiets ?? []).map((diet) => diet.name),
  ];
  const taste = (context.taste ?? []).map(
    (rule) => `${rule.preference_type}: ${rule.ingredient}`,
  );

  return [
    `Meal: ${context.mealSlot}.`,
    `Time: ${context.maxTimeMin} minutes.`,
    `Servings: ${context.servings}.`,
    context.mood?.trim() ? `Mood or craving: ${context.mood.trim()}.` : '',
    pantry.length > 0 ? `Pantry: ${pantry.join(', ')}.` : 'Pantry: common ingredients.',
    diets.length > 0 ? `Diet: ${diets.join(', ')}.` : '',
    taste.length > 0 ? `Taste: ${taste.join('; ')}.` : '',
    `Goal: ${(context.profile.dietGoal ?? 'eat healthier').replace(/_/g, ' ')}.`,
    `Strictness: ${context.strictness.replace(/_/g, ' ')}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

export interface RecipeVectorTable {
  dims: number;
  scale: number;
  vectors: Map<string, Int8Array>;
}

interface RecipeVectorPayload {
  dims?: number;
  scale?: number;
  vectors?: Record<string, string>;
}

let tablePromise: Promise<RecipeVectorTable> | null = null;

/** Decodes the shipped int8 table once, on first use. */
export function loadRecipeVectors(): Promise<RecipeVectorTable> {
  if (!tablePromise) tablePromise = fetchRecipeVectors();
  return tablePromise;
}

async function fetchRecipeVectors(): Promise<RecipeVectorTable> {
  const url = new URL('ai/recipe-vectors.json', document.baseURI);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`The on-device AI recipe table is missing (${response.status}).`);
  }

  const payload = (await response.json()) as RecipeVectorPayload;
  if (
    payload.dims !== 384 ||
    typeof payload.scale !== 'number' ||
    !payload.vectors ||
    typeof payload.vectors !== 'object'
  ) {
    throw new Error('The on-device AI recipe table is not in the expected format.');
  }

  const vectors = new Map<string, Int8Array>();
  for (const [id, encoded] of Object.entries(payload.vectors)) {
    const binary = atob(encoded);
    const values = new Int8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      // Base64 gives unsigned bytes; turn them back into signed int8.
      values[index] = (binary.charCodeAt(index) << 24) >> 24;
    }
    if (values.length !== payload.dims) {
      throw new Error(`The on-device AI recipe table has a bad vector for ${id}.`);
    }
    vectors.set(id, values);
  }

  return { dims: payload.dims, scale: payload.scale, vectors };
}

/** The query is normalised by the model; vectors are normalised int8. */
export function scoreQuantized(query: number[], vector: Int8Array, scale: number): number {
  const length = Math.min(query.length, vector.length);
  let dot = 0;
  for (let index = 0; index < length; index += 1) {
    dot += (query[index] ?? 0) * ((vector[index] ?? 0) / scale);
  }
  return dot;
}

/** Highest score first; ties keep the library order. */
export function orderByScores(scores: number[]): number[] {
  return scores
    .map((score, index) => ({ score, index }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.index);
}
