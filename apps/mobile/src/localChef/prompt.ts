import type { RecipeContext, DistilledRecipe } from '@tastechef/distilled-ai';
import { describeDietGuidance, dietGuidanceFor } from '@tastechef/shared';

function list(values: string[], limit = 8): string {
  return values.filter(Boolean).slice(0, limit).join(', ');
}

function missingAllowance(strictness: RecipeContext['strictness']): string {
  switch (strictness) {
    case 'pantry_only':
      return 'Use only pantry ingredients (salt, pepper, oil and water are free).';
    case 'allow_1':
      return 'You may add at most one ingredient that is not in the pantry.';
    case 'allow_3':
      return 'You may add at most three ingredients that are not in the pantry.';
    case 'allow_5':
      return 'You may add at most five ingredients that are not in the pantry.';
    default:
      return 'You may add whatever common ingredients the recipe needs.';
  }
}

function dietRuleLines(context: RecipeContext): string[] {
  const lines: string[] = [];

  for (const diet of (context.profile.dietTypes ?? []).filter((entry) => entry !== 'omnivore')) {
    const guidance = dietGuidanceFor(diet);
    const avoid = list(
      [
        ...guidance.excludeIngredients,
        ...guidance.excludeCategories,
        ...guidance.excludeAllergens,
        ...guidance.excludeAnimals,
      ],
      8,
    );
    const favour = list([...guidance.preferIngredients, ...guidance.preferTags], 6);
    lines.push(`- ${guidance.name}: avoid ${avoid || 'nothing specific'}${favour ? `; favour ${favour}` : ''}.`);
  }

  for (const custom of context.profile.customDiets ?? []) {
    const avoid = list(
      [
        ...custom.excludeIngredients,
        ...custom.excludeCategories,
        ...custom.excludeAllergens,
        ...custom.excludeAnimals,
      ],
      8,
    );
    const favour = list([...custom.preferIngredients, ...custom.preferTags], 6);
    lines.push(
      `- ${custom.name}: avoid ${avoid || 'nothing specific'}${favour ? `; favour ${favour}` : ''}.`,
    );
  }

  return lines;
}

function hardRuleNames(context: RecipeContext): string[] {
  return (context.taste ?? [])
    .filter((rule) => rule.preference_type === 'allergy' || rule.is_hard_constraint)
    .map((rule) => rule.ingredient);
}

function ingredientLabel(ingredient: DistilledRecipe['ingredients'][number]): string {
  const amount = [ingredient.quantity, ingredient.unit].filter(Boolean).join(' ');
  return amount ? `${amount} ${ingredient.name}` : ingredient.name;
}

/**
 * A deliberately short, line-oriented prompt. Tiny models do much better with a
 * fixed format than with JSON, and the parser repairs small deviations.
 */
export function buildRecipePrompt(context: RecipeContext, base?: DistilledRecipe | null): string {
  const dietLines = dietRuleLines(context);
  const hard = hardRuleNames(context);
  const dislikes = (context.taste ?? [])
    .filter((rule) => rule.preference_type === 'dislike' && !rule.is_hard_constraint)
    .map((rule) => rule.ingredient);
  const likes = (context.taste ?? [])
    .filter((rule) => rule.preference_type === 'like')
    .map((rule) => rule.ingredient);

  const pantry = (context.pantry ?? [])
    .map((item) => item.ingredient)
    .filter(Boolean)
    .slice(0, 16);

  const baseLines = base
    ? [
        `Base idea: ${base.title}`,
        `Base ingredients: ${list(base.ingredients.map((ingredient) => ingredient.name), 10)}`,
      ]
    : [];

  return [
    'You are TasteChef, a practical home cook. Write ONE complete recipe.',
    '',
    `Meal: ${context.mealSlot}. Servings: ${context.servings}. Maximum total time: ${context.maxTimeMin} minutes.`,
    `Pantry: ${pantry.length > 0 ? pantry.join(', ') : 'not much — use common ingredients'}.`,
    missingAllowance(context.strictness),
    ...(context.mood?.trim() ? [`Mood or craving: ${context.mood.trim()}.`] : []),
    ...(dietLines.length > 0 ? ['', 'Diet rules (hard):', ...dietLines] : []),
    ...(hard.length > 0 ? ['', `NEVER use these (allergy or hard rule): ${hard.join(', ')}.`] : []),
    ...(dislikes.length > 0 ? [`Strongly avoid: ${dislikes.join(', ')}.`] : []),
    ...(likes.length > 0 ? [`The cook likes: ${likes.join(', ')}.`] : []),
    ...(baseLines.length > 0 ? ['', ...baseLines] : []),
    '',
    'Rules:',
    '- 4 to 8 ingredients, each with a quantity and unit.',
    '- 3 to 6 short numbered steps.',
    '- Use only real, common food ingredients.',
    '- Stay inside the diet rules and time limit.',
    '- Do not write notes, apologies or extra sections.',
    '',
    'Answer in exactly this format:',
    'TITLE: <short recipe name>',
    'CUISINE: <one word>',
    'PREP: <minutes>',
    'COOK: <minutes>',
    'WHY: <one sentence about the pantry, diet or mood>',
    'INGREDIENTS:',
    '- <quantity> <unit> <ingredient>',
    'STEPS:',
    '1. <step>',
    'TEXTURE: <one sentence about texture>',
  ]
    .filter((line, index, all) => line !== '' || all[index - 1] !== '')
    .join('\n');
}

/**
 * The bundled 135M model is quick but cannot reliably invent a whole recipe.
 * It is, however, good at turning a fixed ingredient list into a sensible
 * method. The library supplies the ingredients, nutrition and timing; the
 * model writes the steps, which are validated before they are shown.
 */
export function buildMethodPrompt(recipe: DistilledRecipe, context: RecipeContext): string {
  const dietLines = dietRuleLines(context);
  const hard = hardRuleNames(context);
  const dislikes = (context.taste ?? [])
    .filter((rule) => rule.preference_type === 'dislike' && !rule.is_hard_constraint)
    .map((rule) => rule.ingredient);

  return [
    'You are TasteChef, a practical home cook. Write the cooking method for this recipe.',
    '',
    `Recipe: ${recipe.title}`,
    `Cuisine: ${recipe.cuisine}`,
    `Servings: ${recipe.servings}`,
    `Total time: ${recipe.prep_time_min + recipe.cook_time_min} minutes`,
    `Ingredients: ${recipe.ingredients.map(ingredientLabel).join('; ')}.`,
    ...(context.mood?.trim() ? [`Mood: ${context.mood.trim()}.`] : []),
    ...(dietLines.length > 0 ? ['', 'Diet rules (hard):', ...dietLines] : []),
    ...(hard.length > 0 ? [`NEVER use these (allergy or hard rule): ${hard.join(', ')}.`] : []),
    ...(dislikes.length > 0 ? [`Strongly avoid: ${dislikes.join(', ')}.`] : []),
    '',
    'Rules:',
    '- Write 4 to 6 short numbered steps, one step per line.',
    '- Use only the ingredients listed above. Salt, pepper, oil and water are free.',
    '- Do not add any other ingredient, a title, notes or an introduction.',
    `- Keep the whole method under ${context.maxTimeMin} minutes.`,
    '',
    'Steps:',
    '1.',
  ].join('\n');
}

/** Kept exported so the app can show the full rules in a debug/consent view. */
export function describeContextForAi(context: RecipeContext): string {
  const lines = [
    `Meal: ${context.mealSlot}`,
    `Servings: ${context.servings}`,
    `Time: ${context.maxTimeMin} min`,
  ];
  for (const diet of context.profile.dietTypes ?? []) {
    lines.push(describeDietGuidance(dietGuidanceFor(diet)));
  }
  for (const custom of context.profile.customDiets ?? []) {
    lines.push(describeDietGuidance(custom));
  }
  return lines.join('\n');
}
