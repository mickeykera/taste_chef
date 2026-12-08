import type { DistilledRecipe, RecipeContext } from '@tastechef/distilled-ai';
import { embedLocalTexts } from './client.js';
import { buildMatchQuery, loadRecipeVectors, orderByScores, scoreQuantized } from './match.js';
import type { LocalAiModelId, LocalAiProgress } from './types.js';

export interface RankLibraryOptions {
  model: Exclude<LocalAiModelId, 'off'>;
  signal?: AbortSignal;
  onProgress?: (progress: LocalAiProgress) => void;
}

export interface RankedLibrary {
  /** Indices into the input recipe array, best match first. */
  order: number[];
  scores: number[];
  model: Exclude<LocalAiModelId, 'off'>;
  durationMs: number;
}

/**
 * Embeds the user's kitchen once, then compares it with the precomputed recipe
 * vectors. The recipes still come from the library, so diet, allergen, pantry
 * and time guarantees are untouched; the model only decides which of the safe
 * options fits the cook's preferences best.
 *
 * The recipe vectors are built at release time (`pnpm model:vectors`) because
 * loading and running the model once per recipe exhausted a 32-bit Android
 * WebView. Only the user's query is embedded on the phone.
 */
export async function rankLibraryRecipes(
  recipes: DistilledRecipe[],
  context: RecipeContext,
  options: RankLibraryOptions,
): Promise<RankedLibrary> {
  if (recipes.length === 0) {
    return {
      order: [],
      scores: [],
      model: options.model,
      durationMs: 0,
    };
  }

  // The table is a local asset, so it can load while the model warms up.
  const tablePromise = loadRecipeVectors();
  const result = await embedLocalTexts({
    model: options.model,
    texts: [buildMatchQuery(context)],
    signal: options.signal,
    onProgress: options.onProgress,
  });

  const query = result.vectors[0];
  if (!query) {
    throw new Error('The on-device AI could not describe your kitchen.');
  }

  const table = await tablePromise;
  if (query.length !== table.dims) {
    throw new Error('The on-device AI returned the wrong vector size.');
  }

  const scores = recipes.map((recipe) => {
    const vector = recipe.template_id ? table.vectors.get(recipe.template_id) : undefined;
    // A synthesized fallback has no library vector. Keep it in the list but
    // after every recipe the model could compare.
    return vector ? scoreQuantized(query, vector, table.scale) : -1;
  });

  return {
    order: orderByScores(scores),
    scores,
    model: result.model,
    durationMs: result.durationMs,
  };
}
