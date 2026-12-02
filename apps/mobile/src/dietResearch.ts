import {
  DietGuidanceSchema,
  buildOfflineDietGuidance,
  dietGuidanceFor,
  dietSlug,
  matchDietPreset,
  type DietGuidance,
  type DietType,
} from '@tastechef/shared';

const API_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/$/, '');

export interface DietResearchResult {
  diet: DietGuidance;
  online: boolean;
  provider: string;
}

interface WikiHit {
  title: string;
  url: string;
  content: string;
}

const FOOD_TERMS = [
  'aged cheese', 'blue cheese', 'parmesan', 'cheese', 'milk', 'yogurt', 'butter', 'cream',
  'eggs', 'chicken', 'beef', 'steak', 'pork', 'bacon', 'ham', 'lamb', 'turkey', 'sausage',
  'fish', 'salmon', 'tuna', 'cod', 'sardines', 'shellfish', 'shrimp', 'prawns', 'tofu',
  'tempeh', 'soy sauce', 'miso', 'edamame', 'lentils', 'chickpeas', 'black beans',
  'kidney beans', 'beans', 'peanuts', 'almonds', 'walnuts', 'cashews', 'sesame', 'bread',
  'pasta', 'noodles', 'rice', 'brown rice', 'quinoa', 'oats', 'wheat', 'barley', 'rye',
  'flour', 'corn', 'potato', 'sweet potato', 'tomato', 'tomatoes', 'onion', 'garlic',
  'broccoli', 'spinach', 'kale', 'carrot', 'bell pepper', 'eggplant', 'mushrooms',
  'avocado', 'banana', 'apple', 'berries', 'orange', 'honey', 'sugar', 'maple syrup',
  'dark chocolate', 'coffee', 'alcohol', 'wine', 'beer', 'olives', 'olive oil', 'coconut',
  'coconut milk', 'vinegar', 'pickles', 'processed food', 'red meat', 'whole grains',
  'legumes', 'beans', 'nuts', 'seeds', 'dairy', 'gluten', 'sodium', 'salt', 'fiber',
];

const AVOID_WORDS = [
  'avoid', 'limit', 'exclude', 'eliminate', 'cut back', 'cut down', 'steer clear',
  'not recommended', 'reduce', 'restrict',
];
const PREFER_WORDS = [
  'eat more', 'include', 'rich in', 'focus on', 'emphasize', 'encourage', 'favor',
  'favour', 'good source', 'aim for', 'recommended',
];

const ADDED_SUGAR = ['sugar', 'honey', 'maple syrup', 'dark chocolate'];
const REFINED_CARBS = [
  'white rice', 'pasta', 'spaghetti', 'bread', 'tortilla', 'pita', 'couscous',
  'breadcrumbs', 'noodles', 'flour', 'cornstarch',
];
const HIGH_SODIUM = [
  'soy sauce', 'miso', 'olives', 'capers', 'pickles', 'parmesan', 'feta', 'cheese',
  'pesto', 'vegetable broth',
];
const PROCESSED = [
  'bread', 'breadcrumbs', 'noodles', 'pasta', 'mayonnaise', 'pesto', 'dark chocolate',
  'salsa', 'sausage', 'bacon', 'ham',
];

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim().toLowerCase()).filter(Boolean))];
}

async function wikipediaResearch(name: string, signal?: AbortSignal): Promise<DietGuidance | null> {
  const searchUrl = new URL('https://en.wikipedia.org/w/api.php');
  searchUrl.searchParams.set('action', 'query');
  searchUrl.searchParams.set('list', 'search');
  searchUrl.searchParams.set('srsearch', `${name} diet`);
  searchUrl.searchParams.set('srlimit', '3');
  searchUrl.searchParams.set('format', 'json');
  searchUrl.searchParams.set('origin', '*');

  const searchResponse = await fetch(searchUrl.toString(), { signal });
  if (!searchResponse.ok) return null;
  const searchBody = (await searchResponse.json()) as {
    query?: { search?: Array<{ title?: string }> };
  };
  const titles = (searchBody.query?.search ?? [])
    .map((result) => result.title)
    .filter((title): title is string => Boolean(title))
    .slice(0, 3);

  const hits: WikiHit[] = [];
  for (const title of titles) {
    try {
      const response = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
        { signal },
      );
      if (!response.ok) continue;
      const summary = (await response.json()) as {
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!summary.extract) continue;
      hits.push({
        title: summary.title ?? title,
        url:
          summary.content_urls?.desktop?.page ??
          `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
        content: summary.extract,
      });
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') throw error;
    }
  }

  if (hits.length === 0) return null;

  const base = buildOfflineDietGuidance(name);
  const excludeIngredients = new Set(base.excludeIngredients);
  const preferIngredients = new Set(base.preferIngredients);
  const rules = new Set(
    [...base.rules].filter(
      (rule) => !/could not verify specific rules|Reconnect and run/i.test(rule),
    ),
  );

  let found = false;
  const sentences = hits
    .flatMap((hit) => `${hit.title}. ${hit.content}`.split(/(?<=[.!?])\s+/))
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 12 && sentence.length <= 500);

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    const avoid = AVOID_WORDS.some((word) => lower.includes(word));
    const prefer = PREFER_WORDS.some((word) => lower.includes(word));
    if (!avoid && !prefer) continue;

    for (const term of FOOD_TERMS) {
      if (!lower.includes(term)) continue;
      if (avoid) {
        excludeIngredients.add(term);
        found = true;
      } else if (prefer) {
        preferIngredients.add(term);
        found = true;
      }
    }

    if (avoid && (lower.includes('sugar') || lower.includes('sweet'))) {
      for (const food of ADDED_SUGAR) excludeIngredients.add(food);
      found = true;
    }
    if (avoid && (lower.includes('sodium') || lower.includes('salt'))) {
      for (const food of HIGH_SODIUM) excludeIngredients.add(food);
      found = true;
    }
    if (avoid && lower.includes('processed')) {
      for (const food of PROCESSED) excludeIngredients.add(food);
      found = true;
    }
    if (avoid && (lower.includes('refined') || lower.includes('carb'))) {
      for (const food of REFINED_CARBS) excludeIngredients.add(food);
      found = true;
    }
  }

  rules.add(
    `Researched from ${hits.length} Wikipedia source${hits.length === 1 ? '' : 's'} on this device; confirm details with a qualified professional for medical diets.`,
  );

  return DietGuidanceSchema.parse({
    ...base,
    slug: dietSlug(name),
    name: name.trim() || base.name,
    summary: found
      ? `A custom “${name}” plan built from public web research and the TasteChef ingredient knowledge base.`
      : `A custom “${name}” plan. Public sources were found, but no clear food rules were stated, so nothing is treated as a hard restriction.`,
    excludeIngredients: unique([...excludeIngredients]),
    preferIngredients: unique([...preferIngredients]),
    rules: [...rules],
    source: 'web',
    confidence: found ? 'medium' : 'low',
    sources: hits.slice(0, 5).map((hit) => ({ title: hit.title, url: hit.url })),
    researchedAt: new Date().toISOString(),
  });
}

/**
 * Resolves a free-text diet into structured recipe rules.
 *
 * Order:
 *   1. If it is a built-in preset, return it instantly (no request).
 *   2. If an API URL is configured, ask `/api/v1/diets/research`.
 *   3. With no API (or if it fails), search Wikipedia directly from the device.
 *   4. If the network is unavailable, use the on-device knowledge base.
 *
 * Only the diet name is sent to any lookup. Nothing here can block cooking: the
 * final branch always returns a usable, low-confidence guidance object.
 */
export async function researchDiet(
  name: string,
  options: { force?: boolean; signal?: AbortSignal } = {},
): Promise<DietResearchResult> {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!clean) {
    return {
      diet: buildOfflineDietGuidance('Custom diet'),
      online: false,
      provider: 'offline',
    };
  }

  const presetId: DietType | null = matchDietPreset(clean);
  if (presetId) {
    return {
      diet: dietGuidanceFor(presetId),
      online: false,
      provider: 'builtin',
    };
  }

  if (API_URL) {
    try {
      const response = await fetch(`${API_URL}/api/v1/diets/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean, force: Boolean(options.force) }),
        signal: options.signal,
      });
      if (response.ok) {
        const body = (await response.json()) as {
          data?: unknown;
          meta?: { provider?: string; online?: boolean };
        };
        const parsed = DietGuidanceSchema.safeParse(body.data);
        if (parsed.success) {
          return {
            diet: parsed.data,
            online: body.meta?.online ?? true,
            provider: body.meta?.provider ?? 'web',
          };
        }
      }
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') throw error;
      // Offline or the API is down: try the keyless device-side lookup below.
    }
  }

  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    try {
      const researched = await wikipediaResearch(clean, options.signal);
      if (researched) {
        return { diet: researched, online: true, provider: 'wikipedia' };
      }
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') throw error;
      // Any lookup failure still falls back to the local rules.
    }
  }

  return {
    diet: buildOfflineDietGuidance(clean),
    online: false,
    provider: 'offline',
  };
}

export function customDietKey(diet: Pick<DietGuidance, 'slug' | 'name'>): string {
  return diet.slug || dietSlug(diet.name);
}

/** Merges a researched diet into a list, replacing the same slug in place. */
export function upsertCustomDiet(
  list: DietGuidance[],
  diet: DietGuidance,
): DietGuidance[] {
  const key = customDietKey(diet);
  const index = list.findIndex((item) => customDietKey(item) === key);
  if (index < 0) return [...list, diet].slice(-12);
  const next = [...list];
  next[index] = diet;
  return next;
}
