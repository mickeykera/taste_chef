import type { MealSlot } from '@tastechef/shared';
import type { RecipeTemplate, TemplateIngredient } from './types.js';
import { titleCase } from './utils.js';

/**
 * The master library.
 *
 * The hand-written corpus in `recipes.ts` holds the signature dishes. This file
 * expands a set of carefully constrained blueprints into complete recipes by
 * swapping protein, vegetable, base and flavour packs. Every variant is a real
 * template with its own ingredients and method — not a label attached to a
 * generic blob — so the engine can filter, scale and validate it exactly like
 * the curated corpus.
 *
 * The result is deterministic: the same app version always ships the same
 * 1,300+ recipes, which makes saved recipes and ratings stable.
 */

type Role = TemplateIngredient['role'];

interface Option {
  name: string;
  qty: number | null;
  unit: string | null;
  role: Role;
  label: string;
  optional?: boolean;
}

interface FlavourPack {
  id: string;
  label: string;
  cuisine: string;
  ingredients: Option[];
  finishStep: string;
  moodTags: string[];
  techniques: string[];
}

interface LibraryStep {
  text: string;
  min?: number;
}

interface Archetype {
  id: string;
  title: string;
  cuisine?: string;
  mealSlots: MealSlot[];
  baseServings: number;
  prepTimeMin: number;
  cookTimeMin: number;
  proteins?: Option[];
  vegetables?: Option[];
  bases?: Option[];
  flavours: string[];
  fixed: Option[];
  ingredients: Array<{
    name: string;
    qty?: number | null;
    unit?: string | null;
    role?: Role;
    optional?: boolean;
  }>;
  steps: LibraryStep[];
  textureNotes: string;
  moodTags: string[];
  techniques: string[];
  description: string;
  variants: number;
}

const opt = (
  name: string,
  qty: number | null,
  unit: string | null,
  role: Role,
  label = titleCase(name),
  optional = false,
): Option => ({ name, qty, unit, role, label, optional });

const SALT = opt('salt', null, null, 'pantry');
const PEPPER = opt('black pepper', null, null, 'pantry');
const OIL = opt('olive oil', 1, 'tbsp', 'pantry');

// ── Protein pools ────────────────────────────────────────────────────────────

const CHICKEN = opt('chicken breast', 300, 'g', 'hero', 'Chicken');
const THIGH = opt('chicken thigh', 300, 'g', 'hero', 'Chicken Thigh');
const TURKEY = opt('turkey breast', 300, 'g', 'hero', 'Turkey');
const GROUND_TURKEY = opt('ground turkey', 300, 'g', 'hero', 'Turkey');
const GROUND_BEEF = opt('ground beef', 300, 'g', 'hero', 'Beef');
const BEEF = opt('beef strips', 300, 'g', 'hero', 'Beef');
const SALMON = opt('salmon', 300, 'g', 'hero', 'Salmon');
const COD = opt('cod', 300, 'g', 'hero', 'Cod');
const SHRIMP = opt('shrimp', 300, 'g', 'hero', 'Shrimp');
const TOFU = opt('tofu', 300, 'g', 'hero', 'Crispy Tofu');
const TEMPEH = opt('tempeh', 250, 'g', 'hero', 'Tempeh');
const CHICKPEAS = opt('chickpeas', 400, 'g', 'hero', 'Chickpea');
const LENTILS = opt('lentils', 350, 'g', 'hero', 'Lentil');
const WHITE_BEANS = opt('white beans', 400, 'g', 'hero', 'White Bean');
const BLACK_BEANS = opt('black beans', 400, 'g', 'hero', 'Black Bean');
const EGGS = opt('eggs', 4, 'piece', 'hero', 'Egg');
const GREEK_YOGURT = opt('greek yogurt', 300, 'g', 'hero', 'Greek Yogurt');
const COCONUT_YOGURT = opt('coconut yogurt', 300, 'g', 'hero', 'Coconut Yogurt');
const COTTAGE_CHEESE = opt('cottage cheese', 300, 'g', 'hero', 'Cottage Cheese');
const PEANUT_BUTTER = opt('peanut butter', 4, 'tbsp', 'hero', 'Peanut Butter');
const AVOCADO = opt('avocado', 2, 'piece', 'hero', 'Avocado');

const ANIMAL_PROTEINS = [CHICKEN, THIGH, TURKEY, GROUND_TURKEY, GROUND_BEEF, BEEF];
const QUICK_PROTEINS = [CHICKEN, SHRIMP, TOFU, CHICKPEAS, EGGS, SALMON];
const ALL_PROTEINS = [...ANIMAL_PROTEINS, SALMON, COD, SHRIMP, TOFU, TEMPEH, CHICKPEAS, LENTILS, WHITE_BEANS];
const GROUND_PROTEINS = [GROUND_BEEF, GROUND_TURKEY, GROUND_BEEF, LENTILS];
const BOWL_PROTEINS = [CHICKEN, TOFU, CHICKPEAS, SALMON, SHRIMP, LENTILS];

// ── Vegetable pools ──────────────────────────────────────────────────────────

const BROCCOLI = opt('broccoli', 300, 'g', 'veg', 'Broccoli');
const BELL_PEPPER = opt('bell pepper', 2, 'piece', 'veg', 'Bell Pepper');
const ZUCCHINI = opt('zucchini', 2, 'piece', 'veg', 'Zucchini');
const SPINACH = opt('spinach', 200, 'g', 'veg', 'Spinach');
const KALE = opt('kale', 200, 'g', 'veg', 'Kale');
const MUSHROOMS = opt('mushrooms', 250, 'g', 'veg', 'Mushroom');
const ASPARAGUS = opt('asparagus', 250, 'g', 'veg', 'Asparagus');
const GREEN_BEANS = opt('green beans', 250, 'g', 'veg', 'Green Bean');
const CAULIFLOWER = opt('cauliflower', 400, 'g', 'veg', 'Cauliflower');
const CARROT = opt('carrot', 3, 'piece', 'veg', 'Carrot');
const PEAS = opt('peas', 200, 'g', 'veg', 'Pea');
const CABBAGE = opt('cabbage', 300, 'g', 'veg', 'Cabbage');
const EGGPLANT = opt('eggplant', 1, 'piece', 'veg', 'Eggplant');
const TOMATO = opt('tomato', 3, 'piece', 'veg', 'Tomato');
const CUCUMBER = opt('cucumber', 1, 'piece', 'veg', 'Cucumber');
const LETTUCE = opt('lettuce', 1, 'head', 'veg', 'Lettuce');
const POTATO = opt('potato', 600, 'g', 'veg', 'Potato');
const SWEET_POTATO = opt('sweet potato', 600, 'g', 'veg', 'Sweet Potato');
const CORN = opt('corn', 200, 'g', 'veg', 'Corn');
const AVOCADO_VEG = opt('avocado', 2, 'piece', 'veg', 'Avocado');
const RED_ONION = opt('red onion', 1, 'piece', 'veg', 'Red Onion');
const CELERY = opt('celery', 3, 'piece', 'veg', 'Celery');

const QUICK_VEG = [BROCCOLI, BELL_PEPPER, ZUCCHINI, SPINACH, MUSHROOMS, ASPARAGUS];
const GREENS = [SPINACH, KALE, BROCCOLI, CABBAGE, GREEN_BEANS, CAULIFLOWER];
const ROOTS = [POTATO, SWEET_POTATO, CARROT, BELL_PEPPER, BROCCOLI, ZUCCHINI];
const TACO_VEG = [BELL_PEPPER, TOMATO, AVOCADO_VEG, CORN, SPINACH, CABBAGE];
const SALAD_VEG = [TOMATO, CUCUMBER, AVOCADO_VEG, BELL_PEPPER, CABBAGE, CARROT];
const STIR_VEG = [BROCCOLI, BELL_PEPPER, ZUCCHINI, CABBAGE, CARROT, GREEN_BEANS];
const CURRY_VEG = [CAULIFLOWER, SPINACH, BROCCOLI, BELL_PEPPER, ZUCCHINI, GREEN_BEANS];
const STUFF_VEG = [BELL_PEPPER, ZUCCHINI, EGGPLANT, MUSHROOMS];

// ── Base pools ───────────────────────────────────────────────────────────────

const WHITE_RICE = opt('white rice', 200, 'g', 'base', 'Rice');
const BROWN_RICE = opt('brown rice', 200, 'g', 'base', 'Brown Rice');
const QUINOA = opt('quinoa', 180, 'g', 'base', 'Quinoa');
const PASTA = opt('pasta', 220, 'g', 'base', 'Pasta');
const NOODLES = opt('noodles', 220, 'g', 'base', 'Noodles');
const COUSCOUS = opt('couscous', 180, 'g', 'base', 'Couscous');
const TORTILLA = opt('tortilla', 4, 'piece', 'base', 'Tortilla');
const CORN_TORTILLA = opt('corn tortilla', 4, 'piece', 'base', 'Corn Tortilla');
const BREAD = opt('bread', 4, 'slice', 'base', 'Toast');
const PITA = opt('pita', 4, 'piece', 'base', 'Pita');
const OATS = opt('oats', 100, 'g', 'base', 'Oat');
const CAULI_RICE = opt('cauliflower', 500, 'g', 'base', 'Cauliflower Rice');
const ZOODLES = opt('zucchini', 3, 'piece', 'base', 'Zoodles');
const FLOUR = opt('flour', 150, 'g', 'base', 'Pancake');

const SHEET_BASES = [POTATO, SWEET_POTATO];
const WRAP_BASES = [TORTILLA, CORN_TORTILLA, PITA, BREAD];
const TACO_BASES = [CORN_TORTILLA, TORTILLA, LETTUCE];

// ── Flavour packs ────────────────────────────────────────────────────────────

const FLAVOURS: FlavourPack[] = [
  {
    id: 'lemon-herb',
    label: 'Lemon-Herb',
    cuisine: 'Mediterranean',
    moodTags: ['fresh', 'herby', 'mediterranean'],
    techniques: ['toss', 'finish'],
    ingredients: [
      opt('olive oil', 2, 'tbsp', 'pantry'),
      opt('garlic', 2, 'clove', 'pantry'),
      opt('lemon', 1, 'piece', 'finish'),
      opt('parsley', 15, 'g', 'finish'),
      opt('feta', 60, 'g', 'finish', 'Feta', true),
    ],
    finishStep: 'Squeeze over the lemon, then fold through the parsley and a glug of olive oil.',
  },
  {
    id: 'tomato-basil',
    label: 'Tomato-Basil',
    cuisine: 'Italian',
    moodTags: ['comfort', 'italian', 'savoury'],
    techniques: ['simmer', 'toss'],
    ingredients: [
      opt('olive oil', 2, 'tbsp', 'pantry'),
      opt('garlic', 2, 'clove', 'pantry'),
      opt('canned tomatoes', 200, 'g', 'base'),
      opt('basil', 10, 'g', 'finish'),
      opt('parmesan', 30, 'g', 'finish', 'Parmesan', true),
    ],
    finishStep: 'Add the tomatoes and basil and simmer until the sauce clings to the pan.',
  },
  {
    id: 'lemon-dill',
    label: 'Lemon-Dill',
    cuisine: 'Greek',
    moodTags: ['fresh', 'greek', 'bright'],
    techniques: ['toss', 'finish'],
    ingredients: [
      opt('olive oil', 2, 'tbsp', 'pantry'),
      opt('garlic', 1, 'clove', 'pantry'),
      opt('lemon', 1, 'piece', 'finish'),
      opt('dill', 10, 'g', 'finish'),
      opt('cucumber', 1, 'piece', 'veg'),
      opt('feta', 60, 'g', 'finish', 'Feta', true),
    ],
    finishStep: 'Squeeze over the lemon and finish with dill and a little olive oil.',
  },
  {
    id: 'smoky-lime',
    label: 'Smoky-Lime',
    cuisine: 'Mexican',
    moodTags: ['spicy', 'smoky', 'mexican'],
    techniques: ['sear', 'toss'],
    ingredients: [
      opt('olive oil', 1, 'tbsp', 'pantry'),
      opt('cumin', 1, 'tsp', 'pantry'),
      opt('paprika', 1, 'tsp', 'pantry'),
      opt('lime', 1, 'piece', 'finish'),
      opt('cilantro', 15, 'g', 'finish'),
      opt('salsa', 100, 'g', 'finish', 'Salsa', true),
    ],
    finishStep: 'Add the cumin and paprika, then squeeze over the lime and scatter with cilantro.',
  },
  {
    id: 'green-curry',
    label: 'Green Curry',
    cuisine: 'Thai',
    moodTags: ['spicy', 'creamy', 'thai'],
    techniques: ['simmer', 'stir'],
    ingredients: [
      opt('coconut milk', 200, 'ml', 'pantry'),
      opt('green curry paste', 2, 'tbsp', 'pantry'),
      opt('lime', 1, 'piece', 'finish'),
      opt('cilantro', 15, 'g', 'finish'),
    ],
    finishStep: 'Pour in the coconut milk and curry paste and simmer until slightly thickened.',
  },
  {
    id: 'soy-ginger',
    label: 'Soy-Ginger',
    cuisine: 'Japanese',
    moodTags: ['umami', 'japanese', 'quick'],
    techniques: ['stir', 'glaze'],
    ingredients: [
      opt('soy sauce', 2, 'tbsp', 'pantry'),
      opt('ginger', 1, 'tbsp', 'pantry'),
      opt('sesame oil', 1, 'tbsp', 'pantry'),
      opt('green onion', 2, 'piece', 'finish'),
      opt('sesame seeds', 1, 'tbsp', 'finish', 'Sesame Seeds', true),
    ],
    finishStep: 'Stir in the soy sauce, ginger and sesame oil and cook until glossy.',
  },
  {
    id: 'spicy-sesame',
    label: 'Spicy Sesame',
    cuisine: 'Korean',
    moodTags: ['spicy', 'korean', 'sticky'],
    techniques: ['sear', 'glaze'],
    ingredients: [
      opt('soy sauce', 2, 'tbsp', 'pantry'),
      opt('sesame oil', 1, 'tbsp', 'pantry'),
      opt('garlic', 2, 'clove', 'pantry'),
      opt('ginger', 1, 'tbsp', 'pantry'),
      opt('chili flakes', 1, 'tsp', 'pantry'),
      opt('honey', 1, 'tbsp', 'finish', 'Honey', true),
    ],
    finishStep: 'Stir in the soy sauce, sesame oil, garlic and chili flakes and cook until sticky.',
  },
  {
    id: 'golden-curry',
    label: 'Golden Curry',
    cuisine: 'Indian',
    moodTags: ['spicy', 'comfort', 'indian'],
    techniques: ['simmer', 'stir'],
    ingredients: [
      opt('curry powder', 2, 'tsp', 'pantry'),
      opt('turmeric', 1, 'tsp', 'pantry'),
      opt('cumin', 1, 'tsp', 'pantry'),
      opt('coconut milk', 200, 'ml', 'pantry'),
      opt('cilantro', 15, 'g', 'finish'),
    ],
    finishStep: 'Add the curry powder, turmeric and coconut milk and simmer until the sauce thickens.',
  },
  {
    id: 'cumin-tahini',
    label: 'Cumin-Tahini',
    cuisine: 'Middle Eastern',
    moodTags: ['nutty', 'middle eastern', 'savoury'],
    techniques: ['toss', 'drizzle'],
    ingredients: [
      opt('olive oil', 2, 'tbsp', 'pantry'),
      opt('cumin', 1, 'tsp', 'pantry'),
      opt('cinnamon', 0.5, 'tsp', 'pantry'),
      opt('lemon', 1, 'piece', 'finish'),
      opt('tahini', 2, 'tbsp', 'finish'),
      opt('parsley', 15, 'g', 'finish'),
    ],
    finishStep: 'Stir the cumin and cinnamon through, then drizzle with tahini and lemon.',
  },
  {
    id: 'moroccan-spice',
    label: 'Moroccan Spice',
    cuisine: 'Moroccan',
    moodTags: ['warm', 'moroccan', 'comfort'],
    techniques: ['simmer', 'stew'],
    ingredients: [
      opt('olive oil', 2, 'tbsp', 'pantry'),
      opt('cumin', 1, 'tsp', 'pantry'),
      opt('cinnamon', 0.5, 'tsp', 'pantry'),
      opt('canned tomatoes', 200, 'g', 'base'),
      opt('cilantro', 15, 'g', 'finish'),
      opt('raisins', 30, 'g', 'finish', 'Raisins', true),
    ],
    finishStep: 'Add the cumin, cinnamon and tomatoes and simmer until the sauce is thick.',
  },
  {
    id: 'smoky-bbq',
    label: 'Smoky BBQ',
    cuisine: 'American',
    moodTags: ['smoky', 'comfort', 'weeknight'],
    techniques: ['sear', 'glaze'],
    ingredients: [
      opt('olive oil', 1, 'tbsp', 'pantry'),
      opt('paprika', 1, 'tsp', 'pantry'),
      opt('mustard', 1, 'tbsp', 'pantry'),
      opt('vinegar', 1, 'tbsp', 'pantry'),
      opt('honey', 1, 'tbsp', 'finish', 'Honey', true),
    ],
    finishStep: 'Brush with mustard, paprika and vinegar and cook until sticky.',
  },
  {
    id: 'butter-herb',
    label: 'Butter-Herb',
    cuisine: 'French',
    moodTags: ['rich', 'french', 'comfort'],
    techniques: ['pan sauce', 'finish'],
    ingredients: [
      opt('butter', 2, 'tbsp', 'pantry'),
      opt('garlic', 2, 'clove', 'pantry'),
      opt('mustard', 1, 'tbsp', 'pantry'),
      opt('dill', 10, 'g', 'finish'),
      opt('cream', 100, 'ml', 'finish', 'Cream', true),
    ],
    finishStep: 'Swirl in the butter, garlic and mustard, then finish with dill.',
  },
  {
    id: 'cajun',
    label: 'Cajun',
    cuisine: 'Cajun',
    moodTags: ['spicy', 'cajun', 'bold'],
    techniques: ['sear', 'stir'],
    ingredients: [
      opt('olive oil', 1, 'tbsp', 'pantry'),
      opt('paprika', 1, 'tsp', 'pantry'),
      opt('chili flakes', 0.5, 'tsp', 'pantry'),
      opt('garlic', 2, 'clove', 'pantry'),
      opt('celery', 2, 'piece', 'veg'),
      opt('bell pepper', 1, 'piece', 'veg'),
    ],
    finishStep: 'Add the paprika, chili flakes, garlic, celery and bell pepper and cook until fragrant.',
  },
  {
    id: 'island-coconut',
    label: 'Island Coconut',
    cuisine: 'Caribbean',
    moodTags: ['tropical', 'caribbean', 'creamy'],
    techniques: ['simmer', 'finish'],
    ingredients: [
      opt('coconut milk', 200, 'ml', 'pantry'),
      opt('lime', 1, 'piece', 'finish'),
      opt('chili', 1, 'piece', 'pantry'),
      opt('paprika', 1, 'tsp', 'pantry'),
      opt('green onion', 2, 'piece', 'finish'),
    ],
    finishStep: 'Pour in the coconut milk with the lime and chili and simmer until creamy.',
  },
  {
    id: 'ginger-soy',
    label: 'Ginger-Soy',
    cuisine: 'Chinese',
    moodTags: ['umami', 'chinese', 'quick'],
    techniques: ['stir-fry', 'glaze'],
    ingredients: [
      opt('soy sauce', 2, 'tbsp', 'pantry'),
      opt('ginger', 1, 'tbsp', 'pantry'),
      opt('garlic', 2, 'clove', 'pantry'),
      opt('sesame oil', 1, 'tbsp', 'pantry'),
      opt('green onion', 2, 'piece', 'finish'),
    ],
    finishStep: 'Add the soy sauce, ginger, garlic and sesame oil and toss until glossy.',
  },
  {
    id: 'herb-lime',
    label: 'Herb-Lime',
    cuisine: 'Vietnamese',
    moodTags: ['fresh', 'vietnamese', 'herby'],
    techniques: ['toss', 'finish'],
    ingredients: [
      opt('lime', 1, 'piece', 'finish'),
      opt('cilantro', 15, 'g', 'finish'),
      opt('soy sauce', 2, 'tbsp', 'pantry'),
      opt('ginger', 1, 'tbsp', 'pantry'),
      opt('chili', 1, 'piece', 'pantry'),
    ],
    finishStep: 'Finish with lime, cilantro, soy sauce and ginger.',
  },
  // Sweet breakfast packs.
  {
    id: 'cinnamon-walnut',
    label: 'Cinnamon-Walnut',
    cuisine: 'Breakfast',
    moodTags: ['sweet', 'cosy', 'breakfast'],
    techniques: ['stir', 'top'],
    ingredients: [
      opt('cinnamon', 1, 'tsp', 'pantry'),
      opt('walnuts', 25, 'g', 'finish'),
      opt('honey', 1, 'tbsp', 'finish', 'Honey', true),
    ],
    finishStep: 'Stir in the cinnamon and top with walnuts and a drizzle of honey.',
  },
  {
    id: 'peanut-swirl',
    label: 'Peanut Swirl',
    cuisine: 'Breakfast',
    moodTags: ['sweet', 'nutty', 'breakfast'],
    techniques: ['stir', 'top'],
    ingredients: [
      opt('peanut butter', 2, 'tbsp', 'finish'),
      opt('banana', 1, 'piece', 'veg'),
      opt('chia seeds', 1, 'tbsp', 'finish', 'Chia', true),
    ],
    finishStep: 'Swirl through the peanut butter and top with banana slices.',
  },
  {
    id: 'berry-vanilla',
    label: 'Berry-Vanilla',
    cuisine: 'Breakfast',
    moodTags: ['fresh', 'sweet', 'breakfast'],
    techniques: ['fold', 'top'],
    ingredients: [
      opt('berries', 120, 'g', 'veg'),
      opt('vanilla', 0.5, 'tsp', 'pantry'),
      opt('chia seeds', 1, 'tbsp', 'finish', 'Chia', true),
    ],
    finishStep: 'Fold through the berries and vanilla.',
  },
  {
    id: 'apple-cinnamon',
    label: 'Apple-Cinnamon',
    cuisine: 'Breakfast',
    moodTags: ['sweet', 'cosy', 'breakfast'],
    techniques: ['stew', 'top'],
    ingredients: [
      opt('apple', 1, 'piece', 'veg'),
      opt('cinnamon', 1, 'tsp', 'pantry'),
      opt('raisins', 25, 'g', 'finish', 'Raisins', true),
    ],
    finishStep: 'Fold in the grated apple and cinnamon.',
  },
  {
    id: 'maple-pecan',
    label: 'Maple-Walnut',
    cuisine: 'Breakfast',
    moodTags: ['sweet', 'maple', 'breakfast'],
    techniques: ['top'],
    ingredients: [
      opt('maple syrup', 1, 'tbsp', 'finish', 'Maple', true),
      opt('walnuts', 25, 'g', 'finish'),
      opt('cinnamon', 0.5, 'tsp', 'pantry'),
    ],
    finishStep: 'Top with walnuts, cinnamon and a drizzle of maple syrup.',
  },
  {
    id: 'coconut-crunch',
    label: 'Coconut-Crunch',
    cuisine: 'Breakfast',
    moodTags: ['tropical', 'sweet', 'breakfast'],
    techniques: ['stir', 'top'],
    ingredients: [
      opt('coconut milk', 100, 'ml', 'pantry'),
      opt('coconut flakes', 20, 'g', 'finish'),
      opt('berries', 80, 'g', 'veg', 'Berries', true),
    ],
    finishStep: 'Stir in the coconut milk and scatter over coconut flakes.',
  },
];

const FLAVOUR_BY_ID = new Map(FLAVOURS.map((flavour) => [flavour.id, flavour]));

const SAVOURY = [
  'lemon-herb',
  'tomato-basil',
  'smoky-lime',
  'green-curry',
  'soy-ginger',
  'spicy-sesame',
  'golden-curry',
  'cumin-tahini',
  'smoky-bbq',
  'butter-herb',
  'cajun',
  'island-coconut',
  'ginger-soy',
  'herb-lime',
  'moroccan-spice',
  'lemon-dill',
];

const SWEET = [
  'cinnamon-walnut',
  'peanut-swirl',
  'berry-vanilla',
  'apple-cinnamon',
  'maple-pecan',
  'coconut-crunch',
];

const STAPLES: Option[] = [SALT, PEPPER];
const OPTIONAL_BREAD = opt('bread', 2, 'slice', 'base', 'Toast', true);

// ── Blueprints ───────────────────────────────────────────────────────────────

const ARCHETYPES: Archetype[] = [
  // Breakfast ────────────────────────────────────────────────────────────────
  {
    id: 'scramble',
    title: '{flavour} {protein} & {veg} Scramble',
    mealSlots: ['breakfast', 'lunch'],
    baseServings: 2,
    prepTimeMin: 5,
    cookTimeMin: 10,
    proteins: [EGGS, TOFU],
    vegetables: [SPINACH, MUSHROOMS, BELL_PEPPER, TOMATO, KALE, ZUCCHINI],
    flavours: ['lemon-herb', 'tomato-basil', 'smoky-lime', 'soy-ginger', 'butter-herb', 'cajun'],
    fixed: [OIL, opt('onion', 0.5, 'piece', 'veg'), opt('garlic', 1, 'clove', 'pantry'), OPTIONAL_BREAD],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Whisk or crumble the {protein} and season with salt and pepper.', min: 1 },
      { text: 'Heat olive oil in a wide skillet, then cook the {veg} until just tender.', min: 4 },
      { text: 'Add the {protein} and fold gently over medium-low heat until just set.', min: 4 },
      { text: '{finish}' },
      { text: 'Serve hot, with toast if you like.', min: 2 },
    ],
    textureNotes: 'The vegetables are cooked hard enough to keep their edges, so the scramble never turns watery.',
    moodTags: ['quick', 'high protein', 'savoury', 'breakfast'],
    techniques: ['fry', 'fold'],
    description: 'A fast savoury scramble built from whatever vegetables are closest to hand.',
    variants: 30,
  },
  {
    id: 'oat-bowl',
    title: '{flavour} {protein} & {fruit} Oats',
    mealSlots: ['breakfast', 'snack'],
    baseServings: 2,
    prepTimeMin: 5,
    cookTimeMin: 5,
    proteins: [GREEK_YOGURT, COCONUT_YOGURT, opt('almond milk', 300, 'ml', 'hero', 'Almond Milk'), opt('milk', 300, 'ml', 'hero', 'Milk')],
    vegetables: [opt('berries', 150, 'g', 'veg', 'Berry'), opt('banana', 2, 'piece', 'veg', 'Banana'), opt('apple', 2, 'piece', 'veg', 'Apple'), opt('raisins', 50, 'g', 'veg', 'Raisin')],
    flavours: SWEET,
    fixed: [OATS],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{fruit}}', role: 'veg' },
      { name: 'oats', qty: 80, unit: 'g', role: 'base' },
      { name: 'chia seeds', qty: 1, unit: 'tbsp', role: 'finish', optional: true },
    ],
    steps: [
      { text: 'Spoon the {protein} into two bowls and loosen with a splash of water if needed.', min: 1 },
      { text: 'Stir the oats through with the {fruit} and let sit for a few minutes.', min: 3 },
      { text: '{finish}' },
    ],
    textureNotes: 'The oats soften in the yogurt while the fruit keeps a fresh bite; add them just before eating if you prefer more texture.',
    moodTags: ['no cook', 'high fiber', 'sweet', 'breakfast'],
    techniques: ['mix', 'top'],
    description: 'A no-cook bowl that balances creamy, chewy and fresh textures.',
    variants: 24,
  },
  {
    id: 'toast',
    title: '{flavour} {protein} & {veg} Toast',
    mealSlots: ['breakfast', 'lunch'],
    baseServings: 2,
    prepTimeMin: 5,
    cookTimeMin: 8,
    proteins: [AVOCADO, EGGS, COTTAGE_CHEESE, SALMON, PEANUT_BUTTER],
    vegetables: [TOMATO, SPINACH, MUSHROOMS, opt('berries', 100, 'g', 'veg', 'Berry')],
    flavours: ['lemon-herb', 'smoky-lime', 'butter-herb', 'smoky-bbq', 'lemon-dill', 'cinnamon-walnut'],
    fixed: [BREAD, OIL],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Toast the bread until crisp and rub lightly with oil.', min: 3 },
      { text: 'Cook or mash the {protein} and season it well.', min: 4 },
      { text: 'Pile the {veg} on top and spoon over the {protein}.', min: 1 },
      { text: '{finish}' },
    ],
    textureNotes: 'Crisp toast keeps the topping from making the bread soggy.',
    moodTags: ['quick', 'breakfast', 'savoury', 'crispy'],
    techniques: ['toast', 'assemble'],
    description: 'Crisp toast with a generous savoury topping.',
    variants: 30,
  },
  {
    id: 'breakfast-hash',
    title: '{flavour} {protein} & {veg} Hash',
    mealSlots: ['breakfast', 'lunch'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 20,
    proteins: [EGGS, CHICKEN, TOFU, CHICKPEAS, TURKEY],
    vegetables: [BELL_PEPPER, SPINACH, BROCCOLI, MUSHROOMS, KALE],
    flavours: ['smoky-lime', 'smoky-bbq', 'cajun', 'lemon-herb', 'soy-ginger', 'island-coconut'],
    fixed: [POTATO, OIL, opt('onion', 1, 'piece', 'veg'), opt('garlic', 2, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Dice the potato and roast or pan-fry in olive oil until crisp and golden.', min: 15 },
      { text: 'Add the onion, garlic and {veg} and cook until softened.', min: 5 },
      { text: 'Add the {protein} and cook through, stirring only occasionally so the pan stays crisp.', min: 6 },
      { text: '{finish}' },
    ],
    textureNotes: 'The potato goes in first and is left alone to crisp; stirring constantly would make it steamy and soft.',
    moodTags: ['crispy', 'hearty', 'breakfast', 'weekend'],
    techniques: ['roast', 'fry'],
    description: 'A crisp potato hash with enough protein to carry you through the morning.',
    variants: 30,
  },
  // Lunch & dinner ────────────────────────────────────────────────────────────
  {
    id: 'grain-bowl',
    title: '{flavour} {protein} & {veg} {base} Bowl',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 10,
    cookTimeMin: 20,
    proteins: BOWL_PROTEINS,
    vegetables: [BROCCOLI, BELL_PEPPER, ZUCCHINI, SPINACH, MUSHROOMS, CARROT],
    bases: [WHITE_RICE, BROWN_RICE, QUINOA, COUSCOUS, CAULI_RICE],
    flavours: SAVOURY,
    fixed: [OIL, opt('onion', 1, 'piece', 'veg'), opt('garlic', 2, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {base} according to its packet, then fluff and keep warm.', min: 10 },
      { text: 'Cook the {protein} in olive oil until browned and cooked through.', min: 8 },
      { text: 'Add the {veg} and cook until tender-crisp.', min: 5 },
      { text: '{finish}' },
      { text: 'Pile everything over the {base} and serve.', min: 1 },
    ],
    textureNotes: 'Cooking the base and the topping separately keeps the grains fluffy instead of turning into a single soft mush.',
    moodTags: ['balanced', 'meal prep', 'high fiber', 'weeknight'],
    techniques: ['sear', 'simmer', 'assemble'],
    description: 'A balanced bowl with a crisp topping and a fluffy base.',
    variants: 72,
  },
  {
    id: 'stir-fry',
    title: '{flavour} {protein} & {veg} Stir-Fry with {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 12,
    proteins: QUICK_PROTEINS,
    vegetables: STIR_VEG,
    bases: [WHITE_RICE, NOODLES, CAULI_RICE],
    flavours: ['soy-ginger', 'spicy-sesame', 'ginger-soy', 'green-curry', 'smoky-lime', 'cajun'],
    fixed: [OIL, opt('garlic', 2, 'clove', 'pantry'), opt('ginger', 1, 'tbsp', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {base} and set it aside.', min: 8 },
      { text: 'Slice the {protein} thinly and stir-fry in a very hot pan until just cooked.', min: 5 },
      { text: 'Add the {veg}, garlic and ginger and keep everything moving.', min: 4 },
      { text: '{finish}' },
      { text: 'Fold through the {base} and serve immediately.', min: 1 },
    ],
    textureNotes: 'A very hot pan and quick cooking keep the vegetables crisp instead of steaming them soft.',
    moodTags: ['quick', 'crispy', 'stir-fry', 'weeknight'],
    techniques: ['stir-fry', 'sear'],
    description: 'A fast, high-heat stir-fry with crunchy vegetables and a glossy sauce.',
    variants: 72,
  },
  {
    id: 'curry',
    title: '{flavour} {protein} & {veg} Curry',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 10,
    cookTimeMin: 25,
    proteins: [CHICKEN, TOFU, CHICKPEAS, LENTILS, SHRIMP, CAULIFLOWER],
    vegetables: CURRY_VEG,
    bases: [WHITE_RICE, BROWN_RICE, QUINOA],
    flavours: ['golden-curry', 'green-curry', 'island-coconut', 'moroccan-spice', 'lemon-herb'],
    fixed: [OIL, opt('onion', 1, 'piece', 'veg'), opt('garlic', 2, 'clove', 'pantry'), opt('ginger', 1, 'tbsp', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {base} and keep it warm.', min: 10 },
      { text: 'Soften the onion, garlic and ginger in olive oil.', min: 5 },
      { text: 'Add the {protein} and {veg} and cook until lightly browned.', min: 8 },
      { text: '{finish}' },
      { text: 'Simmer until the protein is cooked through and the sauce coats the back of a spoon.', min: 8 },
      { text: 'Serve over the {base}.', min: 1 },
    ],
    textureNotes: 'Simmering gently rather than boiling keeps tofu and chicken tender and prevents the sauce from splitting.',
    moodTags: ['comfort', 'spiced', 'curry', 'weeknight'],
    techniques: ['simmer', 'stew'],
    description: 'A fragrant curry that simmers while you set the table.',
    variants: 60,
  },
  {
    id: 'pasta-toss',
    title: '{flavour} {protein} {veg} Pasta',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 5,
    cookTimeMin: 20,
    proteins: [CHICKEN, SHRIMP, TOFU, CHICKPEAS, SALMON],
    vegetables: [SPINACH, TOMATO, MUSHROOMS, ZUCCHINI, BROCCOLI],
    flavours: ['tomato-basil', 'lemon-herb', 'butter-herb', 'cajun', 'lemon-dill', 'smoky-bbq'],
    fixed: [PASTA, OIL, opt('garlic', 2, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Boil the pasta in well-salted water until al dente, reserving a splash of the water.', min: 10 },
      { text: 'Sear the {protein} in olive oil until golden and cooked through.', min: 7 },
      { text: 'Add the {veg} and garlic and cook until just tender.', min: 4 },
      { text: '{finish}' },
      { text: 'Toss with the pasta and enough pasta water to make the sauce cling.', min: 2 },
    ],
    textureNotes: 'Starchy pasta water turns the sauce silky instead of oily.',
    moodTags: ['comfort', 'italian', 'weeknight', 'family'],
    techniques: ['boil', 'sear', 'toss'],
    description: 'Weeknight pasta with a glossy pan sauce and plenty of vegetables.',
    variants: 60,
  },
  {
    id: 'tacos',
    title: '{flavour} {protein} & {veg} Tacos on {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 10,
    cookTimeMin: 15,
    proteins: [CHICKEN, GROUND_BEEF, BLACK_BEANS, TOFU, SHRIMP, WHITE_BEANS],
    vegetables: TACO_VEG,
    bases: [CORN_TORTILLA, TORTILLA, LETTUCE],
    flavours: ['smoky-lime', 'cajun', 'island-coconut', 'smoky-bbq', 'lemon-herb'],
    fixed: [OIL, opt('onion', 0.5, 'piece', 'veg'), opt('garlic', 1, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Warm the {base} in a dry pan and wrap in a clean towel.', min: 3 },
      { text: 'Cook the {protein} with the onion and garlic until browned and cooked through.', min: 8 },
      { text: 'Add the {veg} and cook until just tender.', min: 4 },
      { text: '{finish}' },
      { text: 'Fill the warm {base} and serve with extra lime.', min: 1 },
    ],
    textureNotes: 'Warming the tortillas in a towel keeps them flexible instead of cracking at the fold.',
    moodTags: ['quick', 'handheld', 'spicy', 'family'],
    techniques: ['sear', 'warm', 'assemble'],
    description: 'Fast, foldable tacos with a bright finish.',
    variants: 60,
  },
  {
    id: 'sheet-pan',
    title: '{flavour} {protein} & {veg} {base} Traybake',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 3,
    prepTimeMin: 10,
    cookTimeMin: 30,
    proteins: [CHICKEN, SALMON, TOFU, CHICKPEAS, BEEF, TEMPEH],
    vegetables: [BROCCOLI, BELL_PEPPER, ZUCCHINI, ASPARAGUS, GREEN_BEANS, CARROT],
    bases: SHEET_BASES,
    flavours: ['lemon-herb', 'smoky-bbq', 'cajun', 'golden-curry', 'cumin-tahini', 'tomato-basil'],
    fixed: [OIL, opt('onion', 1, 'piece', 'veg'), opt('garlic', 3, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Heat the oven to 220°C / 425°F.', min: 2 },
      { text: 'Toss the {base}, {veg}, onion and garlic with olive oil and salt on a large tray.', min: 5 },
      { text: 'Nestle the {protein} among the vegetables and season it well.', min: 3 },
      { text: 'Roast until the vegetables are browned at the edges and the protein is cooked through.', min: 25 },
      { text: '{finish}' },
    ],
    textureNotes: 'A hot oven and a single layer give the vegetables crisp edges rather than a steamed finish.',
    moodTags: ['hands off', 'roast', 'family', 'weeknight'],
    techniques: ['roast', 'assemble'],
    description: 'One tray, minimal washing up, deeply roasted flavour.',
    variants: 72,
  },
  {
    id: 'stew',
    title: '{flavour} {protein} & {veg} Stew',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 3,
    prepTimeMin: 10,
    cookTimeMin: 30,
    proteins: [CHICKEN, LENTILS, CHICKPEAS, WHITE_BEANS, BEEF, TOFU],
    vegetables: [CARROT, CELERY, POTATO, BELL_PEPPER, SPINACH, KALE],
    flavours: ['tomato-basil', 'moroccan-spice', 'golden-curry', 'smoky-bbq', 'lemon-herb'],
    fixed: [OIL, opt('onion', 1, 'piece', 'veg'), opt('garlic', 3, 'clove', 'pantry'), opt('vegetable broth', 2, 'cup', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Soften the onion, garlic and {veg} in olive oil.', min: 7 },
      { text: 'Add the {protein} and cook until lightly browned.', min: 6 },
      { text: '{finish}' },
      { text: 'Add the broth and simmer gently until everything is tender and the liquid has thickened.', min: 20 },
      { text: 'Taste, season and serve with bread or rice.', min: 1 },
    ],
    textureNotes: 'A gentle simmer keeps beans and vegetables intact instead of collapsing into a purée.',
    moodTags: ['comfort', 'one pot', 'hearty', 'winter'],
    techniques: ['stew', 'simmer'],
    description: 'A one-pot stew that gets better the longer it sits.',
    variants: 60,
  },
  {
    id: 'salad',
    title: '{flavour} {protein} & {veg} Salad',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 12,
    cookTimeMin: 10,
    proteins: [CHICKEN, CHICKPEAS, SALMON, TOFU, WHITE_BEANS, SHRIMP],
    vegetables: SALAD_VEG,
    flavours: ['lemon-herb', 'lemon-dill', 'cumin-tahini', 'herb-lime', 'smoky-lime', 'butter-herb'],
    fixed: [opt('lettuce', 1, 'head', 'base', 'Lettuce'), OIL, opt('red onion', 0.5, 'piece', 'veg')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: 'lettuce', qty: 1, unit: 'head', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {protein} until golden and cooked through, then let it rest.', min: 8 },
      { text: 'Chop the lettuce, {veg} and red onion and keep them cold and crisp.', min: 5 },
      { text: 'Whisk the dressing ingredients together and season boldly.', min: 2 },
      { text: '{finish}' },
      { text: 'Toss just before serving so the leaves stay crisp.', min: 1 },
    ],
    textureNotes: 'Dressing goes on at the last moment so the leaves stay crunchy rather than wilting.',
    moodTags: ['fresh', 'no cook', 'healthy', 'high fiber'],
    techniques: ['toss', 'sear'],
    description: 'A crisp, generous salad that eats like a full meal.',
    variants: 72,
  },
  {
    id: 'wrap',
    title: '{flavour} {protein} & {veg} Wrap on {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 10,
    proteins: [CHICKEN, TURKEY, TOFU, CHICKPEAS, BLACK_BEANS, SALMON],
    vegetables: [SPINACH, TOMATO, CUCUMBER, CABBAGE, AVOCADO_VEG, BELL_PEPPER],
    bases: WRAP_BASES,
    flavours: ['lemon-herb', 'smoky-lime', 'cumin-tahini', 'herb-lime', 'smoky-bbq'],
    fixed: [OIL, opt('red onion', 0.5, 'piece', 'veg')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {protein} until browned and cooked through, then slice.', min: 8 },
      { text: 'Warm the {base} so it folds without cracking.', min: 2 },
      { text: 'Layer the {base} with the {protein}, {veg} and red onion.', min: 2 },
      { text: '{finish}' },
      { text: 'Roll tightly, cut in half and serve.', min: 1 },
    ],
    textureNotes: 'Warming the wrap makes it pliable; rolling tightly keeps the filling from falling out.',
    moodTags: ['handheld', 'quick', 'lunchbox', 'portable'],
    techniques: ['sear', 'wrap'],
    description: 'A portable wrap with a crunchy filling and a bright sauce.',
    variants: 60,
  },
  {
    id: 'skillet',
    title: '{flavour} {protein} & {veg} Skillet',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 18,
    proteins: ALL_PROTEINS,
    vegetables: QUICK_VEG,
    flavours: SAVOURY,
    fixed: [OIL, opt('onion', 1, 'piece', 'veg'), opt('garlic', 2, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {protein} in olive oil until well browned.', min: 7 },
      { text: 'Add the onion, garlic and {veg} and cook until tender-crisp.', min: 6 },
      { text: '{finish}' },
      { text: 'Cook for another minute so everything is glossy, then serve.', min: 2 },
    ],
    textureNotes: 'Searing the protein first builds flavour; the vegetables go in later so they keep their bite.',
    moodTags: ['quick', 'one pan', 'savoury', 'weeknight'],
    techniques: ['sear', 'fry'],
    description: 'A one-pan dinner with a properly browned protein and crisp vegetables.',
    variants: 72,
  },
  {
    id: 'noodles',
    title: '{flavour} {protein} & {veg} Noodles',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 15,
    proteins: [CHICKEN, SHRIMP, TOFU, BEEF, EGGS],
    vegetables: [BROCCOLI, CABBAGE, BELL_PEPPER, CARROT, GREEN_BEANS],
    bases: [NOODLES, PASTA, ZOODLES],
    flavours: ['soy-ginger', 'spicy-sesame', 'ginger-soy', 'green-curry', 'herb-lime'],
    fixed: [OIL, opt('garlic', 2, 'clove', 'pantry'), opt('ginger', 1, 'tbsp', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {base} until just tender, then drain and toss with a little oil.', min: 7 },
      { text: 'Stir-fry the {protein} over high heat until browned.', min: 5 },
      { text: 'Add the {veg}, garlic and ginger and cook until crisp-tender.', min: 4 },
      { text: '{finish}' },
      { text: 'Fold through the {base} and serve straight away.', min: 1 },
    ],
    textureNotes: 'Oil the noodles as soon as they drain so they stay separate instead of clumping.',
    moodTags: ['quick', 'noodles', 'umami', 'weeknight'],
    techniques: ['boil', 'stir-fry'],
    description: 'Slurpable noodles with a glossy, savoury sauce.',
    variants: 60,
  },
  {
    id: 'rice-bowl',
    title: '{flavour} {protein} & {veg} over {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 20,
    proteins: [CHICKEN, BEEF, TOFU, SALMON, SHRIMP, CHICKPEAS],
    vegetables: [BROCCOLI, BELL_PEPPER, CARROT, CABBAGE, GREEN_BEANS, SPINACH],
    bases: [WHITE_RICE, BROWN_RICE, QUINOA, CAULI_RICE],
    flavours: ['soy-ginger', 'spicy-sesame', 'ginger-soy', 'green-curry', 'island-coconut'],
    fixed: [OIL, opt('garlic', 2, 'clove', 'pantry'), opt('green onion', 2, 'piece', 'finish')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {base} and keep it covered.', min: 12 },
      { text: 'Sear the {protein} in a hot pan until browned and cooked through.', min: 8 },
      { text: 'Add the {veg} and garlic and cook until tender-crisp.', min: 5 },
      { text: '{finish}' },
      { text: 'Spoon over the {base} and scatter with green onion.', min: 1 },
    ],
    textureNotes: 'Resting the rice off the heat for a few minutes makes it fluffy rather than sticky.',
    moodTags: ['quick', 'rice bowl', 'umami', 'meal prep'],
    techniques: ['simmer', 'sear'],
    description: 'A fast rice bowl with a savoury pan topping.',
    variants: 60,
  },
  {
    id: 'stuffed-veg',
    title: '{flavour} {protein}-Stuffed {veg} with {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 12,
    cookTimeMin: 28,
    proteins: [GROUND_TURKEY, GROUND_BEEF, LENTILS, CHICKPEAS, TOFU],
    vegetables: STUFF_VEG,
    bases: [WHITE_RICE, QUINOA, COUSCOUS],
    flavours: ['tomato-basil', 'cumin-tahini', 'golden-curry', 'smoky-lime', 'moroccan-spice'],
    fixed: [OIL, opt('onion', 1, 'piece', 'veg'), opt('garlic', 2, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Heat the oven to 200°C / 400°F and cook the {base}.', min: 10 },
      { text: 'Halve or hollow the {veg} and brush it with olive oil.', min: 5 },
      { text: 'Brown the {protein} with the onion and garlic, then fold in the {base}.', min: 8 },
      { text: '{finish}' },
      { text: 'Fill the {veg}, cover with foil and bake until tender.', min: 20 },
    ],
    textureNotes: 'Covering the dish first steams the vegetable through; uncovering at the end gives it a roasted edge.',
    moodTags: ['comfort', 'baked', 'family', 'weekend'],
    techniques: ['bake', 'stuff'],
    description: 'Roasted vegetables packed with a savoury filling.',
    variants: 60,
  },
  {
    id: 'chili',
    title: '{flavour} {protein} & {veg} Chili',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 3,
    prepTimeMin: 10,
    cookTimeMin: 30,
    proteins: [GROUND_BEEF, GROUND_TURKEY, TOFU, LENTILS, CHICKEN],
    vegetables: [BELL_PEPPER, CORN, CELERY],
    flavours: ['smoky-lime', 'smoky-bbq', 'cajun', 'moroccan-spice'],
    fixed: [
      opt('black beans', 400, 'g', 'hero'),
      opt('canned tomatoes', 400, 'g', 'base'),
      OIL,
      opt('onion', 1, 'piece', 'veg'),
      opt('garlic', 3, 'clove', 'pantry'),
      opt('cumin', 2, 'tsp', 'pantry'),
      opt('paprika', 1, 'tsp', 'pantry'),
    ],
    ingredients: [
      { name: '{{protein}}', role: 'protein' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Brown the {protein} in a heavy pot, then set it aside.', min: 7 },
      { text: 'Soften the onion, garlic, {veg}, cumin and paprika in the same pot.', min: 6 },
      { text: 'Return the protein with the beans and tomatoes.', min: 2 },
      { text: '{finish}' },
      { text: 'Simmer uncovered until thick enough to hold a spoon.', min: 20 },
    ],
    textureNotes: 'Simmering uncovered concentrates the sauce and keeps the beans whole.',
    moodTags: ['comfort', 'one pot', 'spicy', 'batch cook'],
    techniques: ['brown', 'simmer'],
    description: 'A thick, smoky chili that freezes well.',
    variants: 36,
  },
  {
    id: 'skewers',
    title: '{flavour} {protein} & {veg} Skewers',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 12,
    cookTimeMin: 15,
    proteins: [CHICKEN, BEEF, SHRIMP, TOFU, SALMON],
    vegetables: [BELL_PEPPER, ZUCCHINI, RED_ONION, MUSHROOMS, TOMATO],
    flavours: ['lemon-herb', 'smoky-lime', 'cumin-tahini', 'smoky-bbq', 'island-coconut'],
    fixed: [OIL, opt('garlic', 2, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Soak wooden skewers if using them, then heat the grill or a griddle pan.', min: 5 },
      { text: 'Cut the {protein} and {veg} into even pieces and toss with olive oil and garlic.', min: 5 },
      { text: 'Thread everything onto skewers, keeping the pieces snug together.', min: 4 },
      { text: 'Grill, turning often, until charred at the edges and cooked through.', min: 10 },
      { text: '{finish}' },
    ],
    textureNotes: 'Even-sized pieces cook at the same rate, so nothing dries out before the centre is done.',
    moodTags: ['grill', 'summer', 'handheld', 'quick'],
    techniques: ['grill', 'skewer'],
    description: 'Charred skewers with a bright, punchy finish.',
    variants: 48,
  },
  {
    id: 'flatbread',
    title: '{flavour} {protein} & {veg} {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 12,
    proteins: [CHICKEN, CHICKPEAS, TOFU, GROUND_BEEF, SALMON],
    vegetables: [TOMATO, RED_ONION, SPINACH, BELL_PEPPER, ZUCCHINI],
    bases: [PITA, TORTILLA, BREAD],
    flavours: ['cumin-tahini', 'lemon-herb', 'smoky-lime', 'tomato-basil', 'smoky-bbq'],
    fixed: [OIL, opt('garlic', 1, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Cook the {protein} until browned and cooked through.', min: 8 },
      { text: 'Warm the {base} in a dry pan until soft and lightly charred.', min: 3 },
      { text: 'Pile the {protein}, {veg} and garlic onto the {base}.', min: 2 },
      { text: '{finish}' },
      { text: 'Fold or slice and serve warm.', min: 1 },
    ],
    textureNotes: 'Charring the flatbread in a dry pan gives it a crisp outside without making it greasy.',
    moodTags: ['quick', 'handheld', 'flatbread', 'weeknight'],
    techniques: ['sear', 'warm'],
    description: 'Warm flatbread with a savoury topping and plenty of crunch.',
    variants: 48,
  },
  {
    id: 'baked-potato',
    title: '{flavour} {protein} Loaded {veg}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 30,
    proteins: [CHICKEN, CHICKPEAS, TOFU, BEEF, WHITE_BEANS],
    vegetables: [BROCCOLI, SPINACH, MUSHROOMS, CORN, BELL_PEPPER],
    flavours: ['smoky-bbq', 'lemon-herb', 'cajun', 'butter-herb'],
    fixed: [POTATO, OIL, opt('garlic', 2, 'clove', 'pantry'), opt('greek yogurt', 100, 'g', 'finish', 'Yogurt', true)],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Heat the oven to 220°C / 425°F and prick the potatoes all over.', min: 2 },
      { text: 'Bake the potatoes until the skin is crisp and the inside is fluffy.', min: 30 },
      { text: 'Cook the {protein} with the garlic and {veg} until browned.', min: 8 },
      { text: '{finish}' },
      { text: 'Split the potatoes, fluff the insides and pile the topping on.', min: 2 },
    ],
    textureNotes: 'Dry skin and a hot oven give a crisp shell; fluffing the inside lets the steam escape so it stays light.',
    moodTags: ['comfort', 'baked', 'family', 'weeknight'],
    techniques: ['bake', 'sear'],
    description: 'A crisp baked potato turned into a full dinner.',
    variants: 36,
  },
  {
    id: 'meatballs',
    title: '{flavour} {protein} Meatballs with {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 12,
    cookTimeMin: 20,
    proteins: GROUND_PROTEINS,
    bases: [PASTA, COUSCOUS, WHITE_RICE, BREAD],
    flavours: ['tomato-basil', 'cumin-tahini', 'golden-curry', 'smoky-bbq', 'lemon-herb'],
    fixed: [
      OIL,
      opt('onion', 1, 'piece', 'veg'),
      opt('garlic', 2, 'clove', 'pantry'),
      opt('breadcrumbs', 40, 'g', 'binder'),
      opt('eggs', 1, 'piece', 'binder', 'Egg', true),
    ],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Mix the {protein} with breadcrumbs, grated onion, garlic, salt and pepper.', min: 5 },
      { text: 'Roll into small, even meatballs and chill while the pan heats.', min: 4 },
      { text: 'Brown the meatballs in olive oil, turning until crusted on all sides.', min: 8 },
      { text: '{finish}' },
      { text: 'Simmer until cooked through and serve over the {base}.', min: 8 },
    ],
    textureNotes: 'Chilling the mix keeps the meatballs from falling apart in the pan.',
    moodTags: ['comfort', 'family', 'weeknight', 'savoury'],
    techniques: ['brown', 'simmer'],
    description: 'Tender meatballs in a sauce that clings to every bite.',
    variants: 36,
  },
  {
    id: 'fried-rice',
    title: '{flavour} {protein} & {veg} Fried Rice',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 12,
    proteins: [CHICKEN, SHRIMP, EGGS, TOFU, BEEF],
    vegetables: [PEAS, CARROT, BELL_PEPPER, CABBAGE, BROCCOLI, CORN],
    flavours: ['soy-ginger', 'spicy-sesame', 'ginger-soy', 'green-curry', 'cajun'],
    fixed: [WHITE_RICE, OIL, opt('garlic', 2, 'clove', 'pantry'), opt('green onion', 2, 'piece', 'finish')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Use cold, cooked rice and break up any clumps with your fingers.', min: 2 },
      { text: 'Cook the {protein} in a hot oiled pan, then push it to one side.', min: 4 },
      { text: 'Add the {veg} and garlic and stir-fry until hot and crisp-tender.', min: 4 },
      { text: 'Add the rice and press it against the pan to get a little colour.', min: 3 },
      { text: '{finish}' },
      { text: 'Scatter with green onion and serve.', min: 1 },
    ],
    textureNotes: 'Cold rice is drier, so it fries instead of steaming into a soft clump.',
    moodTags: ['quick', 'leftovers', 'crispy', 'weeknight'],
    techniques: ['stir-fry', 'fry'],
    description: 'A fast fried rice that turns cold rice into something crisp and savoury.',
    variants: 48,
  },
  {
    id: 'lettuce-wraps',
    title: '{flavour} {protein} & {veg} Lettuce Wraps',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 10,
    cookTimeMin: 12,
    proteins: [CHICKEN, TOFU, SHRIMP, GROUND_TURKEY, CHICKPEAS],
    vegetables: [CUCUMBER, CARROT, CABBAGE, BELL_PEPPER, CORN],
    bases: [LETTUCE],
    flavours: ['soy-ginger', 'spicy-sesame', 'herb-lime', 'smoky-lime'],
    fixed: [OIL, opt('garlic', 2, 'clove', 'pantry'), opt('ginger', 1, 'tbsp', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: 'lettuce', qty: 1, unit: 'head', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Separate the lettuce into large, intact cups and keep them cold.', min: 3 },
      { text: 'Cook the {protein} in a hot pan until browned and cooked through.', min: 7 },
      { text: 'Add the {veg}, garlic and ginger and cook until just tender.', min: 4 },
      { text: '{finish}' },
      { text: 'Spoon into the lettuce cups and eat with your hands.', min: 1 },
    ],
    textureNotes: 'Cold, crisp lettuce is the point — keep it in the fridge until the filling is ready.',
    moodTags: ['fresh', 'handheld', 'light', 'quick'],
    techniques: ['stir-fry', 'wrap'],
    description: 'Crisp lettuce cups with a hot, savoury filling.',
    variants: 36,
  },
  {
    id: 'cauliflower-rice',
    title: '{flavour} {protein} & {veg} Cauliflower Rice',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 8,
    cookTimeMin: 15,
    proteins: [CHICKEN, SHRIMP, TOFU, CHICKPEAS, SALMON],
    vegetables: [BROCCOLI, SPINACH, BELL_PEPPER, ZUCCHINI, PEAS],
    bases: [CAULI_RICE],
    flavours: ['soy-ginger', 'lemon-herb', 'golden-curry', 'smoky-lime', 'green-curry'],
    fixed: [OIL, opt('garlic', 2, 'clove', 'pantry'), opt('onion', 0.5, 'piece', 'veg')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Pulse or grate the cauliflower into rice-sized pieces.', min: 5 },
      { text: 'Sear the {protein} in a hot pan until browned and cooked through.', min: 7 },
      { text: 'Add the {veg}, onion and garlic and cook until tender-crisp.', min: 4 },
      { text: 'Add the cauliflower rice and fry until tender but not wet.', min: 5 },
      { text: '{finish}' },
    ],
    textureNotes: 'Frying the cauliflower rice in a dry, hot pan drives off moisture so it stays grain-like.',
    moodTags: ['low carb', 'quick', 'light', 'weeknight'],
    techniques: ['fry', 'sear'],
    description: 'A lighter rice bowl where cauliflower takes the base.',
    variants: 36,
  },
  {
    id: 'zoodles',
    title: '{flavour} {protein} & {veg} Zoodles',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 10,
    cookTimeMin: 12,
    proteins: [CHICKEN, SHRIMP, TOFU, CHICKPEAS, SALMON],
    vegetables: [TOMATO, SPINACH, MUSHROOMS, BELL_PEPPER, BROCCOLI],
    bases: [ZOODLES],
    flavours: ['tomato-basil', 'lemon-herb', 'butter-herb', 'smoky-lime', 'green-curry'],
    fixed: [OIL, opt('garlic', 2, 'clove', 'pantry')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Spiralise the zucchini and pat the strands dry.', min: 6 },
      { text: 'Sear the {protein} in olive oil until golden and cooked through.', min: 7 },
      { text: 'Add the {veg} and garlic and cook until just tender.', min: 4 },
      { text: '{finish}' },
      { text: 'Fold in the zoodles for the last minute only, so they stay firm.', min: 1 },
    ],
    textureNotes: 'Salting and drying the zucchini stops the dish turning watery; cook it for barely a minute.',
    moodTags: ['low carb', 'quick', 'fresh', 'weeknight'],
    techniques: ['sear', 'spiralise'],
    description: 'A light, quick bowl with zucchini noodles that keep their bite.',
    variants: 36,
  },
  {
    id: 'couscous',
    title: '{flavour} {protein} & {veg} {base}',
    mealSlots: ['lunch', 'dinner'],
    baseServings: 2,
    prepTimeMin: 10,
    cookTimeMin: 12,
    proteins: [CHICKEN, CHICKPEAS, TOFU, SALMON, WHITE_BEANS],
    vegetables: [TOMATO, CUCUMBER, BELL_PEPPER, CARROT, ZUCCHINI, SPINACH],
    bases: [COUSCOUS, QUINOA],
    flavours: ['cumin-tahini', 'lemon-herb', 'moroccan-spice', 'herb-lime', 'lemon-dill'],
    fixed: [OIL, opt('red onion', 0.5, 'piece', 'veg'), opt('parsley', 15, 'g', 'finish')],
    ingredients: [
      { name: '{{protein}}', role: 'hero' },
      { name: '{{veg}}', role: 'veg' },
      { name: '{{base}}', role: 'base' },
      ...STAPLES,
    ],
    steps: [
      { text: 'Pour boiling water over the {base}, cover and leave for five minutes.', min: 5 },
      { text: 'Sear the {protein} until golden and cooked through.', min: 7 },
      { text: 'Chop the {veg} and red onion finely and fold through the grains.', min: 4 },
      { text: '{finish}' },
      { text: 'Fluff with a fork, top with the {protein} and scatter with parsley.', min: 1 },
    ],
    textureNotes: 'Fluffing with a fork instead of stirring keeps the grains separate and light.',
    moodTags: ['fresh', 'quick', 'lunchbox', 'mediterranean'],
    techniques: ['steam', 'sear', 'fluff'],
    description: 'Fluffy grains with a bright, crunchy salad and a warm topping.',
    variants: 36,
  },
];

interface Combo {
  protein?: Option;
  veg?: Option;
  base?: Option;
  fruit?: Option;
  flavour: FlavourPack;
}

function pick<T>(items: T[] | undefined, index: number): T | undefined {
  if (!items || items.length === 0) return undefined;
  return items[index % items.length];
}

function combosFor(archetype: Archetype): Combo[] {
  const proteins = archetype.proteins;
  const vegetables = archetype.vegetables;
  const bases = archetype.bases;
  const flavours = archetype.flavours
    .map((id) => FLAVOUR_BY_ID.get(id))
    .filter((flavour): flavour is FlavourPack => Boolean(flavour));

  const proteinCount = proteins?.length ?? 1;
  const vegCount = vegetables?.length ?? 1;
  const baseCount = bases?.length ?? 1;
  const total = proteinCount * vegCount * baseCount * flavours.length;
  const target = Math.min(archetype.variants, total);
  const combos: Combo[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < target * 12 && combos.length < target; index += 1) {
    const protein = pick(proteins, index);
    const veg = pick(vegetables, index * 3 + Math.floor(index / Math.max(1, proteinCount)));
    const base = pick(
      bases,
      index * 5 + Math.floor(index / Math.max(1, proteinCount * vegCount)),
    );
    const flavour = flavours[(index * 7) % flavours.length];
    if (!flavour) continue;

    const key = [protein?.name, veg?.name, base?.name, flavour.id].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    combos.push({ protein, veg, base, fruit: veg, flavour });
  }

  // Some blueprints (sweet oats, for example) use the "fruit" token instead of
  // "veg". Copy the chosen vegetable across so both token names resolve.
  for (const combo of combos) {
    combo.fruit = combo.veg;
  }

  return combos;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function materialise(archetype: Archetype, combo: Combo, index: number): RecipeTemplate {
  const tokens: Record<string, string> = {
    protein: combo.protein?.name ?? '',
    veg: combo.veg?.name ?? '',
    base: combo.base?.name ?? '',
    fruit: combo.fruit?.name ?? '',
    flavour: combo.flavour.label,
    finish: combo.flavour.finishStep,
  };
  const labels: Record<string, string> = {
    protein: combo.protein?.label ?? '',
    veg: combo.veg?.label ?? '',
    base: combo.base?.label ?? '',
    fruit: combo.fruit?.label ?? '',
    flavour: combo.flavour.label,
  };

  const replace = (text: string, useLabels: boolean): string =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => {
      const value = useLabels ? labels[key] : tokens[key];
      return value ?? '';
    });

  const tokenOption = (token: string): Option | undefined => {
    if (token === 'protein') return combo.protein;
    if (token === 'veg' || token === 'fruit') return combo.veg;
    if (token === 'base') return combo.base;
    return undefined;
  };

  const ingredients: TemplateIngredient[] = [];
  const seen = new Set<string>();
  const add = (ingredient: TemplateIngredient) => {
    const key = slug(ingredient.name);
    if (!key || seen.has(key)) return;
    seen.add(key);
    ingredients.push(ingredient);
  };

  for (const ingredient of archetype.ingredients) {
    const match = ingredient.name.match(/^\{\{(\w+)\}\}$/);
    if (match) {
      const option = tokenOption(match[1] ?? '');
      if (!option) continue;
      add({
        name: option.name,
        qty: option.qty,
        unit: option.unit,
        role: ingredient.role ?? option.role,
        optional: ingredient.optional ?? option.optional,
      });
      continue;
    }
    add({
      name: ingredient.name,
      qty: ingredient.qty ?? null,
      unit: ingredient.unit ?? null,
      role: ingredient.role ?? 'pantry',
      optional: ingredient.optional,
    });
  }

  for (const fixed of archetype.fixed) {
    add({
      name: fixed.name,
      qty: fixed.qty,
      unit: fixed.unit,
      role: fixed.role,
      optional: fixed.optional,
    });
  }

  for (const flavourIngredient of combo.flavour.ingredients) {
    add({
      name: flavourIngredient.name,
      qty: flavourIngredient.qty,
      unit: flavourIngredient.unit,
      role: flavourIngredient.role,
      optional: flavourIngredient.optional,
    });
  }

  // Make sure there is at least one hero and one vegetable/base anchor.
  if (!ingredients.some((ingredient) => ingredient.role === 'hero' || ingredient.role === 'protein')) {
    add({ name: 'chickpeas', qty: 400, unit: 'g', role: 'hero' });
  }

  const title = replace(archetype.title, true)
    .replace(/\s+/g, ' ')
    .replace(/\s+&$/, '')
    .trim();

  const steps = [
    ...archetype.steps.map((step) => ({
      instruction: replace(step.text, false).replace(/\s+/g, ' ').trim(),
      durationMin: step.min,
    })),
  ].filter((step) => step.instruction.length > 0);

  const textureNotes = replace(archetype.textureNotes, false);
  const description = replace(archetype.description, false);

  return {
    id: `lib-${archetype.id}-${index + 1}-${slug(combo.flavour.id)}`,
    title,
    cuisine: combo.flavour.cuisine || archetype.cuisine || 'Modern',
    mealSlots: archetype.mealSlots,
    baseServings: archetype.baseServings,
    prepTimeMin: archetype.prepTimeMin,
    cookTimeMin: archetype.cookTimeMin,
    ingredients,
    steps,
    textureNotes,
    moodTags: [
      ...new Set([
        ...archetype.moodTags,
        ...combo.flavour.moodTags,
        combo.flavour.cuisine.toLowerCase(),
      ]),
    ],
    techniques: [...new Set([...archetype.techniques, ...combo.flavour.techniques])],
    description,
    substitutions: [],
  };
}

/** Deterministically expands the blueprints into complete recipe templates. */
export function buildLibraryTemplates(): RecipeTemplate[] {
  const templates: RecipeTemplate[] = [];
  const ids = new Set<string>();

  for (const archetype of ARCHETYPES) {
    const combos = combosFor(archetype);
    combos.forEach((combo, index) => {
      const template = materialise(archetype, combo, index);
      if (ids.has(template.id)) return;
      ids.add(template.id);
      templates.push(template);
    });
  }

  return templates;
}

export const LIBRARY_TEMPLATES = buildLibraryTemplates();
