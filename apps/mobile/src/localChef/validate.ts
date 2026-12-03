import { checkAllergens, type RecipeIngredient } from '@tastechef/shared';
import {
  estimateNutrition,
  getIngredientInfo,
  INGREDIENTS,
  ingredientAllowed,
  sameIngredient,
  type DistilledRecipe,
  type RecipeContext,
} from '@tastechef/distilled-ai';
import type { ParsedLocalRecipe } from './parse.js';

const STAPLES = ['salt', 'black pepper', 'water', 'olive oil', 'sugar'];

/**
 * Small additions that a cook would not count as changing the recipe. If the
 * model mentions one of these, it is folded into the ingredient list so the
 * recipe stays complete instead of silently losing an ingredient.
 */
const FREE_EXTRAS = new Set([
  'salt',
  'black pepper',
  'white pepper',
  'water',
  'olive oil',
  'vegetable oil',
  'butter',
  'garlic',
  'onion',
  'red onion',
  'green onion',
  'parsley',
  'cilantro',
  'basil',
  'thyme',
  'oregano',
  'rosemary',
  'dill',
  'chives',
  'lemon',
  'lime',
  'vinegar',
  'soy sauce',
  'honey',
  'sugar',
  'chili flakes',
  'paprika',
  'cumin',
]);

const FREE_CATEGORIES = new Set(['spice', 'condiment', 'fat', 'sweetener', 'other']);
const METHOD_VERBS =
  /\b(cook|heat|add|stir|fry|bake|roast|simmer|boil|mix|toss|serve|season|saut|grill|blend|whisk|fold|drain|chop|slice|warm|rest|combine|pour|spread|top|assemble|marinate|steam|poach|sear|brown)\b/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mentions(text: string, name: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(name.toLowerCase())}([^a-z0-9]|$)`, 'i');
  return pattern.test(text);
}

export interface LocalRecipeValidation {
  recipe: DistilledRecipe | null;
  error?: string;
}

function pantryHas(context: RecipeContext, name: string): boolean {
  if (context.pantry.some((item) => sameIngredient(item.ingredient, name))) return true;
  return Boolean(context.profile.assumeStaples) && STAPLES.some((staple) => sameIngredient(staple, name));
}

function dietName(context: RecipeContext): string {
  const names = (context.profile.dietTypes ?? [])
    .filter((diet) => diet !== 'omnivore')
    .map((diet) => diet.replace(/_/g, ' '));
  const custom = (context.profile.customDiets ?? []).map((diet) => diet.name);
  return [...names, ...custom].join(', ');
}

/**
 * Turns the model's text into a recipe only if it survives the same rules as
 * the library engine: diet exclusions, allergens, time, and complete method.
 */
export function validateParsedRecipe(
  parsed: ParsedLocalRecipe,
  context: RecipeContext,
): LocalRecipeValidation {
  const ingredients = parsed.ingredients.slice(0, 12);
  if (ingredients.length < 3) {
    return { recipe: null, error: 'The recipe did not include enough ingredients.' };
  }
  if (parsed.steps.length < 2) {
    return { recipe: null, error: 'The recipe did not include a complete method.' };
  }

  const totalTime = parsed.prepTimeMin + parsed.cookTimeMin;
  if (totalTime > context.maxTimeMin * 1.25) {
    return {
      recipe: null,
      error: `The recipe took ${totalTime} minutes, over your ${context.maxTimeMin}-minute limit.`,
    };
  }

  const hardConstraints = (context.taste ?? [])
    .filter((rule) => rule.preference_type === 'allergy' || rule.is_hard_constraint)
    .map((rule) => rule.ingredient);

  if (!checkAllergens(ingredients.map((ingredient) => ingredient.name), hardConstraints).safe) {
    return { recipe: null, error: 'The recipe used one of your allergies or hard rules.' };
  }

  const dietTypes = context.profile.dietTypes ?? [];
  const customDiets = context.profile.customDiets ?? [];

  for (const ingredient of ingredients) {
    const info = getIngredientInfo(ingredient.name);
    if (!ingredientAllowed(info, dietTypes, customDiets)) {
      return {
        recipe: null,
        error: `The recipe used ${ingredient.name}, which does not fit ${dietName(context) || 'your diet'}.`,
      };
    }
  }

  const dislikes = (context.taste ?? []).filter(
    (rule) => rule.preference_type === 'dislike' && !rule.is_hard_constraint,
  );
  for (const ingredient of ingredients) {
    const dislike = dislikes.find((rule) => sameIngredient(rule.ingredient, ingredient.name));
    if (dislike && (dislike.acceptable_when ?? []).length === 0) {
      return {
        recipe: null,
        error: `The recipe used ${ingredient.name}, which you asked to avoid.`,
      };
    }
  }

  const recipeIngredients = ingredients.map((ingredient) => ({
    name: ingredient.name,
    quantity: ingredient.quantity,
    unit: ingredient.unit,
    in_pantry: pantryHas(context, ingredient.name),
    notes: undefined,
  }));

  const nutritionInputs = recipeIngredients.map((ingredient) => ({
    name: ingredient.name,
    quantity: ingredient.quantity,
    unit: ingredient.unit,
  }));
  const nutrition = estimateNutrition(nutritionInputs, context.servings);

  const missing = recipeIngredients.filter((ingredient) => !ingredient.in_pantry);
  const diet = dietName(context);
  const hero =
    recipeIngredients.find((ingredient) => {
      const category = getIngredientInfo(ingredient.name).category;
      return category === 'protein' || category === 'seafood' || category === 'legume';
    })?.name ?? recipeIngredients[0]?.name ?? 'your pantry';

  const why =
    parsed.why ||
    `A ${parsed.cuisine.toLowerCase()} ${context.mealSlot} built around ${hero}${
      diet ? ` and kept ${diet}-friendly` : ''
    }.`;

  const missingNote =
    missing.length > 0
      ? ` You have ${recipeIngredients.length - missing.length} of ${recipeIngredients.length} ingredients; add ${missing
          .slice(0, 3)
          .map((ingredient) => ingredient.name)
          .join(', ')} to your list.`
      : ' Everything is in your pantry.';

  const texture =
    parsed.texture ||
    'Cooked hot and fast so the vegetables keep their bite and the main ingredient stays tender.';

  return {
    recipe: {
      title: parsed.title,
      why_it_fits: `${why}${missingNote}`,
      ingredients: recipeIngredients,
      steps: parsed.steps.map((instruction, index) => ({
        order: index + 1,
        instruction,
        duration_min: Math.max(1, Math.round(totalTime / Math.max(1, parsed.steps.length))),
      })),
      texture_notes: texture,
      substitutions: [],
      prep_time_min: parsed.prepTimeMin,
      cook_time_min: parsed.cookTimeMin,
      servings: context.servings,
      nutrition_per_serving: nutrition,
      meal_slot: context.mealSlot,
      cuisine: parsed.cuisine || 'Modern',
      mood_tags: [
        'on-device ai',
        ...(context.mood?.trim()
          ? context.mood
              .toLowerCase()
              .split(/[\s,]+/)
              .filter(Boolean)
              .slice(0, 4)
          : []),
      ],
      allergen_validated: true,
      engine: 'local-llm-v1',
      ai_kind: 'recipe',
    },
  };
}

/**
 * The bundled model writes a method for an existing library recipe. The
 * ingredient list, nutrition and timing stay with the engine, so the recipe is
 * complete even if the model only manages a few good sentences.
 */
export function validateMethodSteps(
  steps: string[],
  recipe: DistilledRecipe,
  context: RecipeContext,
): LocalRecipeValidation {
  if (steps.length < 3) {
    return { recipe: null, error: 'The model did not write enough steps.' };
  }

  const text = steps.join(' ');
  if (!METHOD_VERBS.test(text)) {
    return { recipe: null, error: 'The model did not write a cooking method.' };
  }

  const vague = [
    /according to the (instructions|package|box)/i,
    /remaining ingredients/i,
    /your favou?rite/i,
    /^(prepare|gather) the ingredients$/i,
  ];
  for (const step of steps) {
    if (vague.some((pattern) => pattern.test(step))) {
      return { recipe: null, error: 'The model wrote a vague step instead of a method.' };
    }

    const time = step.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?)/i);
    if (time?.[1]) {
      const amount = Number(time[1]);
      const minutes = /h/i.test(time[2] ?? '') ? amount * 60 : amount;
      if (minutes > context.maxTimeMin * 1.25) {
        return {
          recipe: null,
          error: `One step took ${Math.round(minutes)} minutes, over your ${context.maxTimeMin}-minute limit.`,
        };
      }
    }
  }

  const hardConstraints = (context.taste ?? [])
    .filter((rule) => rule.preference_type === 'allergy' || rule.is_hard_constraint)
    .map((rule) => rule.ingredient);
  const dietTypes = context.profile.dietTypes ?? [];
  const customDiets = context.profile.customDiets ?? [];
  const recipeNames = recipe.ingredients.map((ingredient) => ingredient.name);

  if (!checkAllergens(recipeNames, hardConstraints).safe) {
    return { recipe: null, error: 'The recipe used one of your allergies or hard rules.' };
  }

  const recipeAliasOwners = new Map<string, string>();
  for (const name of recipeNames) {
    const info = getIngredientInfo(name);
    for (const alias of [info.name, ...info.aliases]) {
      recipeAliasOwners.set(alias.toLowerCase(), info.name);
    }
  }

  const mentioned = INGREDIENTS.filter((info) => {
    const matches = [info.name, ...info.aliases].filter((name) => mentions(text, name));
    if (matches.length === 0) return false;

    const ownNameMatched = matches.some((name) => name.toLowerCase() === info.name.toLowerCase());
    const onlySharedAlias = matches.some((name) => {
      const owner = recipeAliasOwners.get(name.toLowerCase());
      return owner !== undefined && !sameIngredient(owner, info.name);
    });
    return ownNameMatched || !onlySharedAlias;
  });

  if (!checkAllergens(mentioned.map((info) => info.name), hardConstraints).safe) {
    return { recipe: null, error: 'The method mentioned one of your allergies or hard rules.' };
  }

  for (const hard of hardConstraints) {
    if (mentions(text, hard)) {
      return { recipe: null, error: `The method mentioned ${hard}, which is a hard rule.` };
    }
  }

  const additions: RecipeIngredient[] = [];
  for (const info of mentioned) {
    if (!ingredientAllowed(info, dietTypes, customDiets)) {
      return {
        recipe: null,
        error: `The method used ${info.name}, which does not fit ${dietName(context) || 'your diet'}.`,
      };
    }

    if (recipeNames.some((name) => sameIngredient(name, info.name))) continue;

    const free =
      FREE_CATEGORIES.has(info.category) || FREE_EXTRAS.has(info.name) || FREE_EXTRAS.has(info.name.toLowerCase());
    if (!free) {
      return {
        recipe: null,
        error: `The method added ${info.name}, which is not in the recipe.`,
      };
    }

    if (additions.some((ingredient) => sameIngredient(ingredient.name, info.name))) continue;
    additions.push({
      name: info.name,
      quantity: null,
      unit: null,
      in_pantry: pantryHas(context, info.name),
      notes: undefined,
    });
  }

  const dislikes = (context.taste ?? []).filter(
    (rule) => rule.preference_type === 'dislike' && !rule.is_hard_constraint,
  );
  for (const rule of dislikes) {
    if ((rule.acceptable_when ?? []).length > 0) continue;
    if (mentions(text, rule.ingredient)) {
      return { recipe: null, error: `The method used ${rule.ingredient}, which you asked to avoid.` };
    }
  }

  const used = recipeNames.filter((name) =>
    mentioned.some((info) => sameIngredient(name, info.name)),
  );
  if (used.length < 2) {
    return { recipe: null, error: 'The model did not use the recipe ingredients.' };
  }

  const duration = Math.max(1, Math.round(recipe.cook_time_min / Math.max(1, steps.length)));

  return {
    recipe: {
      ...recipe,
      ingredients: [...recipe.ingredients, ...additions],
      steps: steps.map((instruction, index) => ({
        order: index + 1,
        instruction,
        duration_min: duration,
      })),
      mood_tags: [...new Set([...recipe.mood_tags, 'on-device ai'])],
      allergen_validated: true,
      engine: 'local-llm-v1',
      ai_kind: 'method',
    },
  };
}
