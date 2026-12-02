import { z } from 'zod';

/**
 * Built-in diet styles plus the structured guidance the offline chef and the
 * LLM prompt both use. Keeping this in @tastechef/shared means the mobile app,
 * the web app and the API all describe a diet the same way.
 */
export const DietTypeSchema = z.enum([
  'omnivore',
  'vegetarian',
  'vegan',
  'pescatarian',
  'halal',
  'kosher',
  'keto',
  'low_carb',
  'high_protein',
  'gluten_free',
  'dairy_free',
  'paleo',
  'mediterranean',
  'dash',
  'flexitarian',
  'whole30',
  'low_fodmap',
  'anti_inflammatory',
  'heart_healthy',
  'diabetic_friendly',
]);

export type DietType = z.infer<typeof DietTypeSchema>;

export type DietGroup = 'everyday' | 'plant' | 'nutrition' | 'health' | 'religious';

export interface DietPreset {
  id: DietType;
  label: string;
  description: string;
  group: DietGroup;
  aliases: string[];
}

/** Ordered for display. The first item is the neutral default. */
export const DIET_PRESETS: DietPreset[] = [
  {
    id: 'omnivore',
    label: 'Omnivore',
    description: 'No food groups excluded.',
    group: 'everyday',
    aliases: ['everything', 'no restrictions', 'normal', 'balanced'],
  },
  {
    id: 'flexitarian',
    label: 'Flexitarian',
    description: 'Mostly plants, with meat or fish now and then.',
    group: 'everyday',
    aliases: ['flexitarian', 'semi vegetarian', 'semi-vegetarian', 'part time vegetarian'],
  },
  {
    id: 'mediterranean',
    label: 'Mediterranean',
    description: 'Olive oil, fish, legumes, vegetables and whole grains.',
    group: 'everyday',
    aliases: ['mediterranean', 'med diet'],
  },
  {
    id: 'vegetarian',
    label: 'Vegetarian',
    description: 'No meat or fish.',
    group: 'plant',
    aliases: ['vegetarian', 'veggie', 'meatless', 'lacto ovo'],
  },
  {
    id: 'vegan',
    label: 'Vegan',
    description: 'No animal products at all.',
    group: 'plant',
    aliases: ['vegan', 'plant based', 'plant-based', 'strict vegetarian'],
  },
  {
    id: 'pescatarian',
    label: 'Pescatarian',
    description: 'Fish and seafood, but no meat.',
    group: 'plant',
    aliases: ['pescatarian', 'pescetarian', 'fish but no meat'],
  },
  {
    id: 'high_protein',
    label: 'High protein',
    description: 'Protein-forward plates for satiety and muscle.',
    group: 'nutrition',
    aliases: ['high protein', 'high-protein', 'protein forward', 'muscle building'],
  },
  {
    id: 'low_carb',
    label: 'Low carb',
    description: 'Fewer refined carbs, more protein and vegetables.',
    group: 'nutrition',
    aliases: ['low carb', 'low-carb', 'lower carb', 'carb conscious'],
  },
  {
    id: 'keto',
    label: 'Keto',
    description: 'Very low net carbs with healthy fats.',
    group: 'nutrition',
    aliases: ['keto', 'ketogenic', 'lchf', 'low carb high fat'],
  },
  {
    id: 'diabetic_friendly',
    label: 'Diabetic friendly',
    description: 'Low glycemic impact, high fiber, no added sugar.',
    group: 'nutrition',
    aliases: ['diabetic', 'diabetes', 'diabetic friendly', 'blood sugar', 'glycemic', 'low gi', 'low sugar'],
  },
  {
    id: 'gluten_free',
    label: 'Gluten free',
    description: 'No wheat, barley, rye or gluten-containing ingredients.',
    group: 'health',
    aliases: ['gluten free', 'gluten-free', 'celiac', 'coeliac', 'no gluten'],
  },
  {
    id: 'dairy_free',
    label: 'Dairy free',
    description: 'No milk, cheese, butter or other dairy.',
    group: 'health',
    aliases: ['dairy free', 'dairy-free', 'lactose free', 'lactose-free', 'no dairy'],
  },
  {
    id: 'paleo',
    label: 'Paleo',
    description: 'Meat, fish, eggs, vegetables, fruit, nuts and seeds.',
    group: 'health',
    aliases: ['paleo', 'paleolithic', 'caveman'],
  },
  {
    id: 'whole30',
    label: 'Whole30',
    description: 'Whole foods only: no grains, legumes, dairy, sugar or alcohol.',
    group: 'health',
    aliases: ['whole30', 'whole 30'],
  },
  {
    id: 'low_fodmap',
    label: 'Low FODMAP',
    description: 'Easier-to-digest meals for sensitive guts.',
    group: 'health',
    aliases: ['low fodmap', 'low-fodmap', 'fodmap', 'ibs diet', 'ibs'],
  },
  {
    id: 'anti_inflammatory',
    label: 'Anti-inflammatory',
    description: 'Fish, leafy greens, berries and olive oil; less refined food.',
    group: 'health',
    aliases: ['anti inflammatory', 'anti-inflammatory', 'inflammation'],
  },
  {
    id: 'heart_healthy',
    label: 'Heart healthy',
    description: 'Low sodium and saturated fat, with fiber and omega-3s.',
    group: 'health',
    aliases: ['heart healthy', 'heart-healthy', 'cardiac', 'low cholesterol', 'cholesterol'],
  },
  {
    id: 'dash',
    label: 'DASH',
    description: 'Blood-pressure friendly: low sodium, lean protein, plants.',
    group: 'health',
    aliases: ['dash', 'dash diet', 'low sodium', 'low-sodium', 'hypertension'],
  },
  {
    id: 'halal',
    label: 'Halal',
    description: 'No pork and no alcohol.',
    group: 'religious',
    aliases: ['halal', 'muslim'],
  },
  {
    id: 'kosher',
    label: 'Kosher',
    description: 'No pork or shellfish; meat and dairy kept separate.',
    group: 'religious',
    aliases: ['kosher', 'jewish'],
  },
];

const presetById = new Map<DietType, DietPreset>(DIET_PRESETS.map((preset) => [preset.id, preset]));

export const DietGuidanceSchema = z.object({
  slug: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  summary: z.string().max(2000).default(''),
  excludeIngredients: z.array(z.string().max(120)).max(120).default([]),
  excludeTags: z.array(z.string().max(60)).max(60).default([]),
  excludeCategories: z.array(z.string().max(60)).max(30).default([]),
  excludeAllergens: z.array(z.string().max(60)).max(20).default([]),
  excludeAnimals: z.array(z.string().max(40)).max(10).default([]),
  preferIngredients: z.array(z.string().max(120)).max(120).default([]),
  preferTags: z.array(z.string().max(60)).max(60).default([]),
  discourageIngredients: z.array(z.string().max(120)).max(120).default([]),
  discourageTags: z.array(z.string().max(60)).max(60).default([]),
  rules: z.array(z.string().max(400)).max(40).default([]),
  source: z.enum(['builtin', 'web', 'offline']).default('offline'),
  confidence: z.enum(['high', 'medium', 'low']).default('medium'),
  sources: z
    .array(
      z.object({
        title: z.string().max(300),
        url: z.string().max(1000),
      }),
    )
    .max(8)
    .default([]),
  researchedAt: z.string().optional().nullable(),
});

export type DietGuidance = z.infer<typeof DietGuidanceSchema>;

export const DietResearchRequestSchema = z.object({
  name: z.string().trim().min(2).max(80),
  force: z.boolean().optional().default(false),
});

export type DietResearchRequest = z.infer<typeof DietResearchRequestSchema>;

function makeGuidance(
  id: DietType,
  summary: string,
  extra: Partial<Omit<DietGuidance, 'slug' | 'name' | 'summary' | 'source' | 'confidence'>> = {},
): DietGuidance {
  const preset = presetById.get(id);
  return DietGuidanceSchema.parse({
    slug: id,
    name: preset?.label ?? id,
    summary,
    ...extra,
    source: 'builtin',
    confidence: 'high',
    researchedAt: null,
  });
}

const ADDED_SUGAR = ['sugar', 'honey', 'maple syrup', 'dark chocolate'];
const REFINED_CARBS = ['white rice', 'pasta', 'spaghetti', 'bread', 'tortilla', 'pita', 'couscous', 'breadcrumbs', 'noodles', 'flour', 'cornstarch'];
const HIGH_SODIUM = ['soy sauce', 'miso', 'olives', 'capers', 'pickles', 'parmesan', 'feta', 'cheese', 'pesto', 'vegetable broth'];
const HIGH_SATURATED_FAT = ['butter', 'cream', 'cheese', 'coconut milk', 'coconut oil', 'dark chocolate', 'mayonnaise'];
const RED_MEAT = ['ground beef', 'beef strips'];
const HIGHLY_PROCESSED = ['bread', 'breadcrumbs', 'noodles', 'pasta', 'mayonnaise', 'pesto', 'dark chocolate', 'salsa'];

/** Structured rules for every built-in diet. Legacy rules still run in code. */
export const DIET_GUIDANCE: Record<DietType, DietGuidance> = {
  omnivore: makeGuidance('omnivore', 'No diet groups are excluded.'),

  flexitarian: makeGuidance(
    'flexitarian',
    'Plant foods fill most of the plate; meat, fish and dairy are optional and used in smaller amounts.',
    {
      preferTags: ['vegan', 'vegetarian', 'legume', 'vegetable', 'whole_grain', 'high_fiber'],
      preferIngredients: ['chickpeas', 'lentils', 'tofu', 'beans', 'broccoli', 'spinach', 'quinoa', 'oats'],
      discourageIngredients: RED_MEAT,
      discourageTags: ['processed'],
      rules: [
        'Make vegetables, legumes and whole grains the center of the meal.',
        'If meat or fish is used, keep it to a small portion or an optional topping.',
        'Prefer plant proteins such as tofu, chickpeas, lentils and beans.',
      ],
    },
  ),

  mediterranean: makeGuidance(
    'mediterranean',
    'A plant-forward pattern built around olive oil, fish, legumes, vegetables, fruit and whole grains.',
    {
      preferTags: ['omega3', 'leafy_green', 'legume', 'whole_grain', 'high_fiber', 'anti_inflammatory'],
      preferIngredients: [
        'olive oil',
        'salmon',
        'cod',
        'tuna',
        'chickpeas',
        'lentils',
        'tomato',
        'canned tomatoes',
        'spinach',
        'kale',
        'walnuts',
        'quinoa',
        'brown rice',
        'greek yogurt',
        'feta',
        'olives',
      ],
      discourageIngredients: [...RED_MEAT, ...ADDED_SUGAR, ...HIGHLY_PROCESSED],
      rules: [
        'Use olive oil as the main fat.',
        'Favor fish, legumes and vegetables over red meat.',
        'Keep added sugar and highly processed foods occasional.',
      ],
    },
  ),

  vegetarian: makeGuidance('vegetarian', 'No meat, poultry or seafood; eggs and dairy are allowed.', {
    excludeAnimals: ['meat', 'seafood'],
    preferTags: ['vegetarian', 'legume', 'vegetable', 'whole_grain', 'high_fiber'],
    rules: [
      'Do not use meat, poultry, fish or seafood.',
      'Eggs, dairy, tofu, legumes, nuts and seeds are allowed.',
      'Include a protein source at every meal.',
    ],
  }),

  vegan: makeGuidance('vegan', 'No animal products of any kind.', {
    excludeAnimals: ['meat', 'seafood', 'dairy', 'egg', 'honey'],
    preferTags: ['vegan', 'legume', 'vegetable', 'whole_grain', 'high_fiber'],
    rules: [
      'Do not use meat, poultry, fish, seafood, dairy, eggs or honey.',
      'Use plant proteins such as tofu, tempeh, chickpeas, lentils and beans.',
      'Check condiments and stocks for hidden dairy, egg or honey.',
    ],
  }),

  pescatarian: makeGuidance('pescatarian', 'Fish and seafood are allowed; meat and poultry are not.', {
    excludeAnimals: ['meat'],
    preferTags: ['omega3', 'vegetarian', 'legume', 'vegetable'],
    rules: [
      'Do not use meat or poultry.',
      'Fish, seafood, eggs, dairy, legumes and tofu are allowed.',
      'Favor fish with healthy fats such as salmon, sardines or cod.',
    ],
  }),

  high_protein: makeGuidance('high_protein', 'Protein-forward meals for satiety and muscle support.', {
    preferTags: ['high_protein', 'lean_protein', 'legume'],
    preferIngredients: ['chicken breast', 'turkey breast', 'eggs', 'greek yogurt', 'tofu', 'tempeh', 'lentils', 'chickpeas', 'salmon', 'tuna'],
    rules: [
      'Aim for a clear protein source in every recipe.',
      'Prefer lean proteins and plant proteins over fatty processed meat.',
      'Keep the plate balanced with vegetables and fiber.',
    ],
  }),

  low_carb: makeGuidance('low_carb', 'Fewer refined carbohydrates, with protein and vegetables doing the work.', {
    excludeIngredients: ADDED_SUGAR,
    preferTags: ['high_protein', 'vegetable', 'leafy_green', 'healthy_fat'],
    discourageIngredients: REFINED_CARBS,
    rules: [
      'Limit refined carbs such as white rice, bread, pasta and sugar.',
      'Favor non-starchy vegetables, protein and healthy fats.',
      'Keep starchy portions modest rather than eliminating them entirely.',
    ],
  }),

  keto: makeGuidance('keto', 'Very low net carbs with moderate protein and healthy fats.', {
    excludeIngredients: [...ADDED_SUGAR, ...REFINED_CARBS, 'potato', 'sweet potato', 'banana', 'corn', 'oats', 'quinoa'],
    preferTags: ['keto_friendly', 'healthy_fat', 'high_protein', 'leafy_green'],
    rules: [
      'Keep net carbs very low, roughly 15g or less per serving.',
      'Avoid grains, sugar, potatoes, bread, pasta and other high-carb ingredients.',
      'Use healthy fats such as olive oil, avocado, nuts and oily fish.',
    ],
  }),

  diabetic_friendly: makeGuidance(
    'diabetic_friendly',
    'Low glycemic impact, high fiber and no added sugar.',
    {
      excludeTags: [],
      excludeIngredients: [...ADDED_SUGAR, ...REFINED_CARBS],
      preferTags: ['high_fiber', 'low_glycemic', 'legume', 'leafy_green', 'protein'],
      preferIngredients: ['lentils', 'chickpeas', 'beans', 'quinoa', 'brown rice', 'oats', 'spinach', 'kale', 'broccoli', 'salmon', 'chicken breast', 'eggs'],
      rules: [
        'Avoid added sugar and refined grains.',
        'Favor high-fiber carbohydrates, legumes and non-starchy vegetables.',
        'Pair carbohydrates with protein, fat and fiber to soften the blood-sugar impact.',
      ],
    },
  ),

  gluten_free: makeGuidance('gluten_free', 'No wheat, barley, rye or other gluten-containing ingredients.', {
    excludeAllergens: ['gluten'],
    excludeIngredients: ['wheat', 'barley', 'rye', 'bread', 'pasta', 'spaghetti', 'couscous', 'pita', 'tortilla', 'noodles', 'flour', 'breadcrumbs', 'soy sauce'],
    rules: [
      'Do not use wheat, barley, rye or gluten-containing bread, pasta, flour or sauces.',
      'Use gluten-free grains such as rice, quinoa, corn tortillas or potatoes.',
      'Check condiments such as soy sauce and stock for hidden gluten.',
    ],
  }),

  dairy_free: makeGuidance('dairy_free', 'No milk, cheese, butter, yogurt or other dairy.', {
    excludeAllergens: ['dairy'],
    excludeAnimals: ['dairy'],
    excludeCategories: ['dairy'],
    rules: [
      'Do not use milk, cheese, butter, yogurt, cream or ghee.',
      'Use olive oil, coconut milk, plant milk or plant yogurt instead.',
      'Check baked goods and condiments for hidden dairy.',
    ],
  }),

  paleo: makeGuidance('paleo', 'Meat, fish, eggs, vegetables, fruit, nuts and seeds; no grains, legumes, dairy or refined sugar.', {
    excludeCategories: ['grain', 'legume', 'dairy', 'sweetener'],
    excludeTags: ['processed', 'added_sugar', 'alcohol'],
    preferTags: ['paleo', 'high_protein', 'vegetable', 'healthy_fat'],
    rules: [
      'Do not use grains, legumes, dairy or refined sweeteners.',
      'Build meals from meat, fish, eggs, vegetables, fruit, nuts and seeds.',
      'Use olive oil, coconut oil or animal fats for cooking.',
    ],
  }),

  whole30: makeGuidance(
    'whole30',
    'Whole foods only: no grains, legumes, dairy, added sugar, alcohol or processed food.',
    {
      excludeCategories: ['grain', 'legume', 'dairy', 'sweetener'],
      excludeTags: ['alcohol', 'added_sugar', 'processed'],
      preferTags: ['whole_food', 'vegetable', 'leafy_green', 'omega3', 'high_protein'],
      rules: [
        'Do not use grains, legumes, dairy, added sugar, alcohol or processed foods.',
        'Do not use honey, maple syrup or other sweeteners either.',
        'Build meals from meat, fish, eggs, vegetables, fruit, nuts and seeds.',
      ],
    },
  ),

  low_fodmap: makeGuidance(
    'low_fodmap',
    'Lower-FODMAP choices for people with sensitive digestion or IBS.',
    {
      excludeTags: ['high_fodmap'],
      excludeIngredients: [
        'onion',
        'red onion',
        'garlic',
        'chickpeas',
        'lentils',
        'white beans',
        'black beans',
        'kidney beans',
        'milk',
        'apple',
        'pear',
        'mango',
        'honey',
        'mushrooms',
        'cauliflower',
        'wheat',
        'bread',
        'pasta',
        'spaghetti',
        'couscous',
        'pita',
        'tortilla',
        'noodles',
        'flour',
        'breadcrumbs',
      ],
      preferTags: ['low_fodmap', 'leafy_green'],
      preferIngredients: [
        'rice',
        'quinoa',
        'potato',
        'carrot',
        'zucchini',
        'spinach',
        'kale',
        'bell pepper',
        'chicken breast',
        'salmon',
        'eggs',
        'olive oil',
        'ginger',
        'green onion',
      ],
      rules: [
        'Avoid high-FODMAP ingredients such as onion, garlic, wheat, beans, lentils, milk and honey.',
        'Use rice, quinoa, potatoes, carrots, zucchini and leafy greens as staples.',
        'Use garlic-infused olive oil or the green tops of spring onion for flavor instead of onion and garlic.',
      ],
    },
  ),

  anti_inflammatory: makeGuidance(
    'anti_inflammatory',
    'Fish, leafy greens, berries, nuts and olive oil, with fewer refined and processed foods.',
    {
      excludeTags: [],
      excludeIngredients: [...ADDED_SUGAR, ...REFINED_CARBS, ...HIGHLY_PROCESSED, ...RED_MEAT],
      preferTags: ['omega3', 'leafy_green', 'anti_inflammatory', 'high_fiber', 'berry'],
      preferIngredients: ['salmon', 'cod', 'tuna', 'walnuts', 'olive oil', 'berries', 'spinach', 'kale', 'broccoli', 'turmeric', 'ginger', 'quinoa', 'lentils'],
      rules: [
        'Favor oily fish, leafy greens, berries, nuts, olive oil and colorful vegetables.',
        'Limit refined carbohydrates, added sugar, processed food and red meat.',
        'Use anti-inflammatory aromatics such as turmeric and ginger.',
      ],
    },
  ),

  heart_healthy: makeGuidance(
    'heart_healthy',
    'Lower sodium and saturated fat, with fiber, vegetables and omega-3 fats.',
    {
      excludeTags: [],
      excludeIngredients: [
        ...RED_MEAT,
        ...ADDED_SUGAR,
        ...HIGHLY_PROCESSED,
        ...HIGH_SODIUM,
        ...HIGH_SATURATED_FAT,
      ],
      preferTags: ['omega3', 'whole_grain', 'leafy_green', 'high_fiber', 'low_sodium'],
      preferIngredients: ['salmon', 'cod', 'tuna', 'oats', 'brown rice', 'quinoa', 'lentils', 'chickpeas', 'spinach', 'kale', 'broccoli', 'olive oil', 'walnuts'],
      rules: [
        'Keep sodium low; season with herbs, citrus, garlic and spices instead of salty condiments.',
        'Limit red meat, butter, cream and processed foods.',
        'Favor fish, legumes, whole grains, vegetables and olive oil.',
      ],
    },
  ),

  dash: makeGuidance(
    'dash',
    'A blood-pressure friendly pattern: low sodium, lean protein, vegetables, fruit and whole grains.',
    {
      excludeTags: [],
      excludeIngredients: [...RED_MEAT, ...HIGHLY_PROCESSED, ...ADDED_SUGAR, ...HIGH_SODIUM],
      preferTags: ['leafy_green', 'whole_grain', 'high_fiber', 'omega3', 'lean_protein', 'low_sodium'],
      preferIngredients: ['chicken breast', 'turkey breast', 'salmon', 'cod', 'lentils', 'chickpeas', 'oats', 'brown rice', 'quinoa', 'spinach', 'kale', 'broccoli', 'carrot', 'yogurt'],
      rules: [
        'Keep sodium low; avoid salty condiments such as soy sauce, miso, olives, pickles and cured cheese.',
        'Favor lean poultry, fish, legumes, vegetables, fruit and whole grains.',
        'Limit red meat, sweets and highly processed foods.',
      ],
    },
  ),

  halal: makeGuidance('halal', 'No pork or alcohol; other meats must be halal.', {
    excludeTags: ['pork', 'alcohol'],
    rules: [
      'Do not use pork, bacon, ham, lard or alcohol.',
      'Use halal-certified meat where possible.',
      'Seafood, eggs, dairy, legumes and vegetables are allowed.',
    ],
  }),

  kosher: makeGuidance('kosher', 'No pork or shellfish, and meat and dairy are not mixed.', {
    excludeTags: ['pork', 'alcohol'],
    excludeAllergens: ['shellfish'],
    rules: [
      'Do not use pork, shellfish or non-kosher animals.',
      'Do not mix meat and dairy in the same recipe.',
      'Use kosher-certified ingredients where possible.',
    ],
  }),
};

export function dietPreset(id: DietType): DietPreset | undefined {
  return presetById.get(id);
}

export function dietGuidanceFor(id: DietType): DietGuidance {
  return DIET_GUIDANCE[id];
}

export function normalizeDietName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function dietSlug(value: string): string {
  return normalizeDietName(value).replace(/ /g, '-') || 'custom-diet';
}

/** Finds a built-in preset from a free-text diet name or alias. */
export function matchDietPreset(value: string): DietType | null {
  const normalized = normalizeDietName(value);
  if (!normalized) return null;

  for (const preset of DIET_PRESETS) {
    const candidates = [preset.id, preset.label, ...preset.aliases].map(normalizeDietName);
    if (candidates.includes(normalized)) return preset.id;
  }

  // "No gluten" is a custom avoidance request, not the same thing as choosing
  // the gluten-free preset: it may also exclude other foods.
  if (/(^|\b)(no|without|avoid|avoiding|exclude|excluding|free from|free of)\b/.test(normalized)) {
    return null;
  }

  // Allow natural phrases such as "my cardiologist wants a low sodium diet".
  for (const preset of DIET_PRESETS) {
    const aliases = [preset.label, ...preset.aliases]
      .map(normalizeDietName)
      .filter((alias) => alias.length >= 4);
    if (
      aliases.some(
        (alias) =>
          normalized === alias ||
          normalized.startsWith(`${alias} `) ||
          normalized.endsWith(` ${alias}`) ||
          normalized.includes(` ${alias} `),
      )
    ) {
      return preset.id;
    }
  }

  return null;
}

export interface DietIngredientFacts {
  name: string;
  aliases?: string[];
  category?: string;
  tags?: string[];
  allergens?: string[];
  animal?: string;
}

function dietTermMatches(term: string, facts: DietIngredientFacts): boolean {
  const needle = normalizeDietName(term);
  if (!needle) return false;
  const names = [facts.name, ...(facts.aliases ?? [])].map(normalizeDietName);
  return names.some((name) => {
    if (name === needle) return true;
    const words = name.split(' ');
    return words.includes(needle) || name.includes(` ${needle} `) || name.startsWith(`${needle} `) || name.endsWith(` ${needle}`);
  });
}

/** Hard exclusions from a researched or built-in diet. */
export function dietAllowsIngredient(guidance: DietGuidance, facts: DietIngredientFacts): boolean {
  if (facts.category && guidance.excludeCategories.includes(facts.category)) return false;
  if (facts.animal && guidance.excludeAnimals.includes(facts.animal)) return false;
  if (facts.allergens && guidance.excludeAllergens.some((allergen) => facts.allergens?.includes(allergen))) {
    return false;
  }
  if (facts.tags && guidance.excludeTags.some((tag) => facts.tags?.includes(tag))) return false;
  if (guidance.excludeIngredients.some((term) => dietTermMatches(term, facts))) return false;
  return true;
}

/** Soft score used to prefer dishes that lean into the diet. */
export function dietPreferenceScore(guidance: DietGuidance, facts: DietIngredientFacts): number {
  let score = 0;
  if (facts.tags) {
    score += facts.tags.filter((tag) => guidance.preferTags.includes(tag)).length;
    score -= facts.tags.filter((tag) => guidance.discourageTags.includes(tag)).length * 0.8;
  }
  if (guidance.preferIngredients.some((term) => dietTermMatches(term, facts))) score += 1;
  if (guidance.discourageIngredients.some((term) => dietTermMatches(term, facts))) score -= 0.8;
  return score;
}

/** Human-readable block shared by the LLM prompt and the mobile UI. */
export function describeDietGuidance(guidance: DietGuidance): string {
  const lines = [`${guidance.name}: ${guidance.summary}`];
  if (guidance.excludeIngredients.length > 0) {
    lines.push(`Avoid ingredients: ${guidance.excludeIngredients.join(', ')}.`);
  }
  if (guidance.excludeCategories.length > 0) {
    lines.push(`Avoid food groups: ${guidance.excludeCategories.join(', ')}.`);
  }
  if (guidance.excludeAllergens.length > 0) {
    lines.push(`Avoid allergens: ${guidance.excludeAllergens.join(', ')}.`);
  }
  if (guidance.excludeAnimals.length > 0) {
    lines.push(`Avoid: ${guidance.excludeAnimals.join(', ')}.`);
  }
  if (guidance.excludeTags.length > 0) {
    lines.push(`Avoid tags: ${guidance.excludeTags.join(', ')}.`);
  }
  if (guidance.preferIngredients.length > 0) {
    lines.push(`Favor: ${guidance.preferIngredients.join(', ')}.`);
  }
  if (guidance.preferTags.length > 0) {
    lines.push(`Favor qualities: ${guidance.preferTags.join(', ')}.`);
  }
  if (guidance.discourageTags.length > 0) {
    lines.push(`Limit: ${guidance.discourageTags.join(', ')}.`);
  }
  if (guidance.discourageIngredients.length > 0) {
    lines.push(`Use less often: ${guidance.discourageIngredients.join(', ')}.`);
  }
  for (const rule of guidance.rules) lines.push(`- ${rule}`);
  return lines.filter(Boolean).join('\n');
}

const NIGHTSHADES = ['tomato', 'canned tomatoes', 'bell pepper', 'eggplant', 'potato', 'chili', 'paprika'];
const HIGH_HISTAMINE = [
  'canned tomatoes',
  'vinegar',
  'pickles',
  'olives',
  'capers',
  'miso',
  'soy sauce',
  'parmesan',
  'avocado',
  'spinach',
  'eggplant',
  'dark chocolate',
];
const HIGH_OXALATE = ['spinach', 'almonds', 'sesame seeds', 'tahini', 'dark chocolate', 'potato', 'sweet potato'];
const ROOT_VEGETABLES = ['onion', 'red onion', 'garlic', 'potato', 'sweet potato', 'carrot', 'ginger', 'turmeric'];

function uniq(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim().toLowerCase()).filter(Boolean))];
}

function addAll(target: string[], values: string[]): void {
  target.push(...values);
}

/**
 * Offline fallback used when no search provider is configured, the device is
 * offline, or research fails. It never blocks recipe generation: unknown diets
 * get a low-confidence, whole-food nudge rather than invented hard rules.
 */
export function buildOfflineDietGuidance(value: string): DietGuidance {
  const name = value.trim().replace(/\s+/g, ' ').slice(0, 80);
  const presetId = matchDietPreset(name);

  if (presetId) {
    const guidance = dietGuidanceFor(presetId);
    return {
      ...guidance,
      name: guidance.name === presetId ? name || guidance.name : guidance.name,
      source: 'builtin',
      confidence: 'high',
      researchedAt: null,
    };
  }

  const normalized = normalizeDietName(name);
  const rawLower = name.toLowerCase();
  const excludeIngredients: string[] = [];
  const excludeTags: string[] = [];
  const excludeCategories: string[] = [];
  const excludeAllergens: string[] = [];
  const excludeAnimals: string[] = [];
  const preferIngredients: string[] = [];
  const preferTags: string[] = [];
  const discourageIngredients: string[] = [];
  const discourageTags: string[] = [];
  const rules: string[] = [];

  const has = (...terms: string[]) => terms.some((term) => normalized.includes(term));

  const freeText = [...rawLower.matchAll(/(?:no|without|free from|free of|avoid|avoiding|exclude|excluding)\s+([a-z0-9 ,&/-]{2,80})/g)]
    .map((match) => match[1] ?? '')
    .join(' and ');

  const avoidText = freeText || (has('free', 'avoid', 'no ') ? normalized : '');

  if (has('nightshade')) addAll(excludeIngredients, NIGHTSHADES);
  if (has('histamine')) addAll(excludeIngredients, HIGH_HISTAMINE);
  if (has('oxalate')) addAll(excludeIngredients, HIGH_OXALATE);
  if (has('root vegetable') || has('jain')) addAll(excludeIngredients, ROOT_VEGETABLES);
  if (has('onion', 'garlic') && has('no ', 'without', 'avoid', 'free')) {
    addAll(excludeIngredients, ['onion', 'red onion', 'garlic']);
  }

  if (has('vegan', 'plant based', 'plant-based', 'animal product')) {
    addAll(excludeAnimals, ['meat', 'seafood', 'dairy', 'egg', 'honey']);
  } else if (has('vegetarian', 'meatless')) {
    addAll(excludeAnimals, ['meat', 'seafood']);
  } else if (has('pescatarian', 'pescetarian')) {
    addAll(excludeAnimals, ['meat']);
  }

  if (has('gluten', 'celiac', 'coeliac', 'wheat free', 'no wheat')) {
    addAll(excludeAllergens, ['gluten']);
    addAll(excludeIngredients, ['wheat', 'barley', 'rye', 'bread', 'pasta', 'spaghetti', 'couscous', 'pita', 'noodles', 'flour', 'breadcrumbs']);
  }
  if (has('dairy free', 'no dairy', 'lactose', 'milk free')) {
    addAll(excludeAllergens, ['dairy']);
    addAll(excludeCategories, ['dairy']);
    addAll(excludeAnimals, ['dairy']);
  }
  if (has('nut free', 'no nuts', 'tree nut', 'peanut free')) {
    addAll(excludeAllergens, ['peanut', 'tree_nut']);
  }
  if (has('soy free', 'no soy')) {
    addAll(excludeAllergens, ['soy']);
    addAll(excludeIngredients, ['tofu', 'tempeh', 'edamame', 'soy sauce', 'miso']);
  }
  if (has('egg free', 'no eggs')) {
    addAll(excludeAllergens, ['egg']);
    addAll(excludeIngredients, ['eggs', 'mayonnaise']);
  }
  if (has('shellfish free', 'no shellfish')) addAll(excludeAllergens, ['shellfish']);
  if (has('fish free', 'no fish')) addAll(excludeAllergens, ['fish']);
  if (has('sesame free', 'no sesame')) addAll(excludeAllergens, ['sesame']);
  if (has('pork free', 'no pork', 'pork')) addAll(excludeTags, ['pork']);
  if (has('alcohol free', 'no alcohol')) addAll(excludeTags, ['alcohol']);
  if (has('red meat') && has('no ', 'avoid', 'without', 'free')) addAll(excludeIngredients, RED_MEAT);
  if (has('processed')) addAll(excludeIngredients, HIGHLY_PROCESSED);
  if (has('added sugar', 'refined sugar', 'sugar free', 'no sugar')) addAll(excludeIngredients, ADDED_SUGAR);
  if (has('refined carb', 'white flour', 'white rice', 'no carb')) addAll(excludeIngredients, REFINED_CARBS);
  if (has('low sodium', 'low salt', 'no salt', 'reduce sodium', 'hypertension')) addAll(excludeIngredients, HIGH_SODIUM);
  if (has('low fat', 'low cholesterol', 'cholesterol')) addAll(excludeIngredients, HIGH_SATURATED_FAT);
  if (has('low fodmap', 'fodmap', 'ibs')) addAll(excludeIngredients, dietGuidanceFor('low_fodmap').excludeIngredients);
  if (has('high fiber', 'high fibre')) addAll(preferTags, ['high_fiber', 'legume', 'whole_grain']);
  if (has('high protein', 'protein')) addAll(preferTags, ['high_protein', 'lean_protein']);
  if (has('heart', 'cardiac')) addAll(preferTags, ['omega3', 'whole_grain', 'leafy_green']);
  if (has('anti inflammatory', 'inflammation')) {
    addAll(preferTags, ['omega3', 'leafy_green', 'anti_inflammatory', 'berry']);
    addAll(discourageTags, ['processed', 'added_sugar', 'red_meat']);
  }
  if (has('diabetic', 'diabetes', 'blood sugar', 'glycemic', 'low sugar')) {
    addAll(excludeTags, ['added_sugar', 'refined_carb']);
    addAll(preferTags, ['high_fiber', 'low_glycemic', 'legume']);
  }
  if (has('mediterranean')) {
    addAll(preferTags, ['omega3', 'legume', 'whole_grain', 'anti_inflammatory']);
    addAll(discourageTags, ['red_meat', 'added_sugar']);
  }
  if (has('dash')) addAll(preferTags, ['leafy_green', 'whole_grain', 'low_sodium']);

  // Parse explicit lists like "no dairy, gluten and peanuts".
  if (avoidText) {
    const chunks = avoidText
      .split(/,| and | or |\/|&/)
      .map((chunk) => chunk.replace(/\b(foods?|products?|ingredients?|diet|please)\b/g, '').trim())
      .filter((chunk) => chunk.length >= 3 && chunk.length <= 40)
      .slice(0, 10);

    for (const chunk of chunks) {
      if (chunk.includes('nightshade')) addAll(excludeIngredients, NIGHTSHADES);
      else if (chunk.includes('root vegetable')) addAll(excludeIngredients, ROOT_VEGETABLES);
      else if (chunk.includes('dairy') || chunk.includes('milk')) {
        addAll(excludeAllergens, ['dairy']);
        addAll(excludeCategories, ['dairy']);
        addAll(excludeAnimals, ['dairy']);
      } else if (chunk.includes('gluten') || chunk.includes('wheat')) {
        addAll(excludeAllergens, ['gluten']);
        addAll(excludeIngredients, ['wheat', 'barley', 'rye', 'bread', 'pasta', 'spaghetti', 'couscous', 'pita', 'noodles', 'flour', 'breadcrumbs']);
      } else if (chunk.includes('nut') || chunk.includes('peanut')) {
        addAll(excludeAllergens, ['peanut', 'tree_nut']);
      } else if (chunk.includes('soy')) {
        addAll(excludeAllergens, ['soy']);
        addAll(excludeIngredients, ['tofu', 'tempeh', 'edamame', 'soy sauce', 'miso']);
      } else if (chunk.includes('egg')) {
        addAll(excludeAllergens, ['egg']);
        addAll(excludeIngredients, ['eggs', 'mayonnaise']);
      } else if (chunk.includes('shellfish')) addAll(excludeAllergens, ['shellfish']);
      else if (chunk.includes('fish') || chunk.includes('seafood')) addAll(excludeAnimals, ['seafood']);
      else if (chunk.includes('meat') || chunk.includes('poultry')) addAll(excludeAnimals, ['meat']);
      else if (chunk.includes('red meat')) addAll(excludeIngredients, RED_MEAT);
      else if (chunk.includes('pork')) addAll(excludeTags, ['pork']);
      else if (chunk.includes('sugar')) addAll(excludeIngredients, ADDED_SUGAR);
      else if (chunk.includes('carb')) addAll(excludeIngredients, REFINED_CARBS);
      else if (chunk.includes('salt') || chunk.includes('sodium')) addAll(excludeIngredients, HIGH_SODIUM);
      else if (chunk.includes('legume') || chunk.includes('bean')) addAll(excludeCategories, ['legume']);
      else if (chunk.includes('grain')) addAll(excludeCategories, ['grain']);
      else if (chunk.includes('processed')) addAll(excludeIngredients, HIGHLY_PROCESSED);
      else if (chunk.includes('alcohol')) addAll(excludeTags, ['alcohol']);
      else if (chunk.includes('fat')) addAll(excludeIngredients, HIGH_SATURATED_FAT);
      else addAll(excludeIngredients, [chunk]);
    }
  }

  if (excludeIngredients.length > 0 || excludeTags.length > 0 || excludeCategories.length > 0 || excludeAllergens.length > 0 || excludeAnimals.length > 0) {
    rules.push('These rules came from the diet name and the built-in food knowledge base. Reconnect to verify details from the web.');
  }

  const known = rules.length > 0;
  if (known) {
    rules.unshift('Treat this as a food preference, not medical advice. Check with a clinician for medical diets.');
    if (preferTags.length === 0 && excludeCategories.length > 0) {
      preferTags.push('high_fiber', 'vegetable');
    }
  } else {
    rules.push('I could not verify specific rules for this diet offline, so the chef will keep meals whole-food focused.');
    rules.push('Reconnect and run the search to add verified restrictions.');
    discourageTags.push('processed', 'added_sugar');
  }

  return DietGuidanceSchema.parse({
    slug: dietSlug(name),
    name: name || 'Custom diet',
    summary: known
      ? `A custom “${name}” plan translated into the ingredients and food groups TasteChef knows.`
      : `A custom “${name}” plan. No verified rules were available offline, so nothing is treated as a hard restriction.`,
    excludeIngredients: uniq(excludeIngredients),
    excludeTags: uniq(excludeTags),
    excludeCategories: uniq(excludeCategories),
    excludeAllergens: uniq(excludeAllergens),
    excludeAnimals: uniq(excludeAnimals),
    preferIngredients: uniq(preferIngredients),
    preferTags: uniq(preferTags),
    discourageIngredients: uniq(discourageIngredients),
    discourageTags: uniq(discourageTags),
    rules: uniq(rules),
    source: 'offline',
    confidence: known ? 'medium' : 'low',
    sources: [],
    researchedAt: null,
  });
}
