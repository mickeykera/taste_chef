import type { DistilledRecipe, RecipeContext } from '@tastechef/distilled-ai';
import { runLocalModel } from './client.js';
import { parseMethodText, parseRecipeText } from './parse.js';
import { buildMethodPrompt, buildRecipePrompt } from './prompt.js';
import type { LocalAiModelId, LocalAiProgress } from './types.js';
import { validateMethodSteps, validateParsedRecipe } from './validate.js';

export interface GenerateLocalRecipeOptions {
  model: Exclude<LocalAiModelId, 'off'>;
  base?: DistilledRecipe | null;
  signal?: AbortSignal;
  onProgress?: (progress: LocalAiProgress) => void;
  onToken?: (text: string) => void;
}

export interface GeneratedLocalRecipe {
  recipe: DistilledRecipe;
  raw: string;
  model: Exclude<LocalAiModelId, 'off'>;
  durationMs: number;
  attempts: number;
}

export interface GenerateLocalMethodOptions {
  model: Exclude<LocalAiModelId, 'off'>;
  signal?: AbortSignal;
  onProgress?: (progress: LocalAiProgress) => void;
  onToken?: (text: string) => void;
}

/**
 * Asks the on-device model for a recipe, parses it, then enforces the same diet
 * and allergen rules as the library. A malformed or unsafe answer is retried
 * once with a stricter reminder; after that the caller keeps the library menu.
 */
export async function generateLocalRecipe(
  context: RecipeContext,
  options: GenerateLocalRecipeOptions,
): Promise<GeneratedLocalRecipe> {
  let lastError = 'The local model did not produce a complete recipe.';

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const reminder =
      attempt === 1
        ? ''
        : `\n\nYour previous answer was rejected: ${lastError}\nWrite a fresh recipe. Follow the format exactly and use no forbidden ingredients.`;
    const prompt = `${buildRecipePrompt(context, attempt === 1 ? options.base : null)}${reminder}`;

    const result = await runLocalModel({
      model: options.model,
      prompt,
      maxNewTokens: attempt === 1 ? 340 : 300,
      chat: true,
      signal: options.signal,
      onProgress: options.onProgress,
      onToken: options.onToken,
    });

    const parsed = parseRecipeText(result.text);
    if (!parsed) {
      lastError = 'The answer did not follow the requested recipe format.';
      continue;
    }

    const validation = validateParsedRecipe(parsed, context);
    if (validation.recipe) {
      return {
        recipe: validation.recipe,
        raw: result.text,
        model: result.model,
        durationMs: result.durationMs,
        attempts: attempt,
      };
    }

    lastError = validation.error ?? lastError;
  }

  throw new Error(lastError);
}

/**
 * Uses the built-in 135M model for the task it is good at: writing the method
 * for an existing recipe. The library keeps ownership of ingredients,
 * nutrition and timings, so a bad sentence can only cost the method, never the
 * diet or allergen guarantees.
 */
export async function generateLocalMethod(
  recipe: DistilledRecipe,
  context: RecipeContext,
  options: GenerateLocalMethodOptions,
): Promise<GeneratedLocalRecipe> {
  let lastError = 'The model did not write a complete method.';

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const reminder =
      attempt === 1
        ? ''
        : `\n\nYour previous method was rejected: ${lastError}\nWrite a fresh method. Use only the listed ingredients and follow the numbered steps format.`;
    const prompt = `${buildMethodPrompt(recipe, context)}${reminder}`;

    const result = await runLocalModel({
      model: options.model,
      prompt,
      maxNewTokens: attempt === 1 ? 150 : 130,
      doSample: false,
      chat: false,
      signal: options.signal,
      onProgress: options.onProgress,
      onToken: options.onToken,
    });

    const steps = parseMethodText(result.text);
    if (!steps) {
      lastError = 'The answer was not a numbered cooking method.';
      continue;
    }

    const validation = validateMethodSteps(steps, recipe, context);
    if (validation.recipe) {
      return {
        recipe: {
          ...validation.recipe,
          title: `${recipe.title} · AI draft`,
          why_it_fits: `An on-device AI draft that uses the chef's ingredients. Taste and adjust as you cook. ${recipe.why_it_fits}`,
        },
        raw: result.text,
        model: result.model,
        durationMs: result.durationMs,
        attempts: attempt,
      };
    }

    lastError = validation.error ?? lastError;
  }

  throw new Error(lastError);
}
