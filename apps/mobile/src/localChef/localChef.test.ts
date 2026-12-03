import { describe, expect, it } from 'vitest';
import type { DistilledRecipe, RecipeContext } from '@tastechef/distilled-ai';
import { parseMethodText, parseRecipeText } from './parse.js';
import { validateMethodSteps, validateParsedRecipe } from './validate.js';

const recipe: DistilledRecipe = {
  title: 'Lemon-Herb Chicken & Broccoli Rice Bowl',
  why_it_fits: 'Uses the chicken and broccoli already in the pantry.',
  ingredients: [
    { name: 'chicken breast', quantity: '300', unit: 'g', in_pantry: true },
    { name: 'broccoli', quantity: '300', unit: 'g', in_pantry: true },
    { name: 'white rice', quantity: '200', unit: 'g', in_pantry: true },
    { name: 'olive oil', quantity: '2', unit: 'tbsp', in_pantry: true },
    { name: 'garlic', quantity: '2', unit: 'clove', in_pantry: true },
    { name: 'lemon', quantity: '1', unit: 'piece', in_pantry: true },
    { name: 'parsley', quantity: '15', unit: 'g', in_pantry: false },
  ],
  steps: [
    { order: 1, instruction: 'Cook the rice.', duration_min: 10 },
    { order: 2, instruction: 'Sear the chicken.', duration_min: 8 },
    { order: 3, instruction: 'Add the broccoli and serve.', duration_min: 2 },
  ],
  texture_notes: 'Juicy chicken and crisp broccoli.',
  substitutions: [],
  prep_time_min: 10,
  cook_time_min: 20,
  servings: 2,
  nutrition_per_serving: { calories: 520, protein_g: 42, carbs_g: 55, fat_g: 14, fiber_g: 6 },
  meal_slot: 'dinner',
  cuisine: 'Mediterranean',
  mood_tags: ['fresh', 'high protein'],
  allergen_validated: true,
  engine: 'distilled-chef-v1',
};

function context(overrides: Partial<RecipeContext> = {}): RecipeContext {
  return {
    mealSlot: 'dinner',
    maxTimeMin: 30,
    servings: 2,
    strictness: 'allow_3',
    mood: 'cosy and spicy',
    profile: {
      dietTypes: ['omnivore'],
      customDiets: [],
      dietGoal: 'eat_healthier',
      calorieTarget: 600,
      assumeStaples: true,
    },
    pantry: [
      { ingredient: 'chicken breast', quantity: '2', unit: 'piece' },
      { ingredient: 'broccoli', quantity: '1', unit: 'head' },
      { ingredient: 'white rice', quantity: '1', unit: 'cup' },
    ],
    taste: [],
    ...overrides,
  };
}

const goodSteps = [
  'Heat the olive oil in a wide pan.',
  'Sear the chicken breast until golden and cooked through.',
  'Add the broccoli and garlic and cook until tender-crisp.',
  'Fold through the white rice, then finish with lemon and parsley.',
];

describe('local method parser', () => {
  it('reads numbered steps and drops the numbering', () => {
    expect(
      parseMethodText(
        '1. Heat the oil.\n2. Sear the chicken until golden.\n3. Add the broccoli and rice.\n4. Finish with lemon.',
      ),
    ).toEqual([
      'Heat the oil.',
      'Sear the chicken until golden.',
      'Add the broccoli and rice.',
      'Finish with lemon.',
    ]);
  });

  it('handles a continuation after the prompt ends with "1."', () => {
    expect(
      parseMethodText(' Heat the oil.\n2. Sear the chicken until golden.\n3. Add the broccoli.\n4. Serve.'),
    ).toHaveLength(4);
  });

  it('ignores an instructions header and step prefixes', () => {
    expect(
      parseMethodText(
        'Instructions:\nStep 1: Heat the oil.\nStep 2: Sear the chicken.\nStep 3: Add the broccoli.\nStep 4: Serve.',
      ),
    ).toEqual(['Heat the oil.', 'Sear the chicken.', 'Add the broccoli.', 'Serve.']);
  });

  it('rejects an answer that is not a method', () => {
    expect(parseMethodText('Heat the oil.')).toBeNull();
    expect(parseMethodText('')).toBeNull();
  });
});

describe('full recipe parser', () => {
  it('rejects an echoed prompt placeholder', () => {
    expect(
      parseRecipeText(
        'TITLE: <short recipe name>\nCUISINE: <one word>\nPREP: <minutes>\nCOOK: <minutes>\nINGREDIENTS:\n- <quantity> <unit> <ingredient>\nSTEPS:\n1. <step>',
      ),
    ).toBeNull();
  });

  it('accepts a complete line-format recipe', () => {
    const parsed = parseRecipeText(
      [
        'TITLE: Spicy Chicken Rice',
        'CUISINE: Mexican',
        'PREP: 10',
        'COOK: 20',
        'WHY: Uses the pantry chicken and rice.',
        'INGREDIENTS:',
        '- 300 g chicken breast',
        '- 200 g white rice',
        '- 200 g spinach',
        '- 1 can canned tomatoes',
        'STEPS:',
        '1. Cook the rice.',
        '2. Brown the chicken with the tomatoes.',
        '3. Fold in the spinach and serve.',
        'TEXTURE: Tender chicken with a thick sauce.',
      ].join('\n'),
    );
    expect(parsed?.title).toBe('Spicy Chicken Rice');
    expect(parsed?.ingredients).toHaveLength(4);
    expect(parsed?.steps).toHaveLength(3);
  });
});

describe('local method validation', () => {
  it('turns a good method into an AI recipe while keeping the library ingredients', () => {
    const result = validateMethodSteps(goodSteps, recipe, context());
    expect(result.recipe).not.toBeNull();
    expect(result.recipe?.engine).toBe('local-llm-v1');
    expect(result.recipe?.ai_kind).toBe('method');
    expect(result.recipe?.ingredients.map((ingredient) => ingredient.name)).toEqual(
      recipe.ingredients.map((ingredient) => ingredient.name),
    );
    expect(result.recipe?.steps).toHaveLength(4);
  });

  it('folds free seasonings into the ingredient list', () => {
    const result = validateMethodSteps(
      [...goodSteps, 'Season with salt and black pepper.'],
      recipe,
      context(),
    );
    expect(result.recipe).not.toBeNull();
    expect(result.recipe?.ingredients.some((ingredient) => ingredient.name === 'salt')).toBe(true);
    expect(
      result.recipe?.ingredients.some((ingredient) => ingredient.name === 'black pepper'),
    ).toBe(true);
  });

  it('rejects an unlisted main ingredient', () => {
    const result = validateMethodSteps(
      [
        'Heat the olive oil.',
        'Sear the salmon until cooked through.',
        'Add the broccoli and rice.',
        'Finish with lemon.',
      ],
      recipe,
      context(),
    );
    expect(result.recipe).toBeNull();
    expect(result.error).toMatch(/salmon/i);
  });

  it('rejects a hard allergen mentioned in the method', () => {
    const result = validateMethodSteps(
      [...goodSteps, 'Finish with a spoon of peanut butter.'],
      recipe,
      context({
        taste: [
          { ingredient: 'peanut', preference_type: 'allergy', is_hard_constraint: true },
        ],
      }),
    );
    expect(result.recipe).toBeNull();
    expect(result.error).toMatch(/allerg/i);
  });

  it('rejects a method that breaks the diet', () => {
    const result = validateMethodSteps(
      [...goodSteps, 'Swirl in the butter before serving.'],
      recipe,
      context({ profile: { ...context().profile, dietTypes: ['vegan'] } }),
    );
    expect(result.recipe).toBeNull();
    expect(result.error).toMatch(/vegan|diet/i);
  });

  it('rejects a method that ignores the recipe ingredients', () => {
    const result = validateMethodSteps(
      ['Heat a pan.', 'Cook something for a while.', 'Serve it on a plate.'],
      recipe,
      context(),
    );
    expect(result.recipe).toBeNull();
  });
});

describe('full recipe validation', () => {
  it('keeps a valid AI recipe', () => {
    const parsed = parseRecipeText(
      [
        'TITLE: Spicy Chicken Rice',
        'CUISINE: Mexican',
        'PREP: 10',
        'COOK: 20',
        'INGREDIENTS:',
        '- 300 g chicken breast',
        '- 200 g white rice',
        '- 200 g spinach',
        '- 1 can canned tomatoes',
        'STEPS:',
        '1. Cook the rice.',
        '2. Brown the chicken with the tomatoes.',
        '3. Fold in the spinach and serve.',
      ].join('\n'),
    );
    expect(parsed).not.toBeNull();
    const result = validateParsedRecipe(parsed!, context());
    expect(result.recipe?.ai_kind).toBe('recipe');
  });

  it('rejects an AI recipe over the time limit', () => {
    const parsed = parseRecipeText(
      [
        'TITLE: Slow Chicken',
        'CUISINE: French',
        'PREP: 20',
        'COOK: 90',
        'INGREDIENTS:',
        '- 300 g chicken breast',
        '- 200 g white rice',
        '- 200 g spinach',
        'STEPS:',
        '1. Cook everything.',
        '2. Serve.',
      ].join('\n'),
    );
    expect(parsed).not.toBeNull();
    const result = validateParsedRecipe(parsed!, context({ maxTimeMin: 30 }));
    expect(result.recipe).toBeNull();
    expect(result.error).toMatch(/time|minute/i);
  });
});
