import {
  DIET_PRESETS,
  DietGuidanceSchema,
  buildOfflineDietGuidance,
  dietGuidanceFor,
  dietSlug,
  matchDietPreset,
  normalizeDietName,
  type DietGuidance,
} from '@tastechef/shared';
import { INGREDIENTS } from '@tastechef/distilled-ai';
import { getLLMProvider } from './llm/index.js';

export interface SearchHit {
  title: string;
  url: string;
  content: string;
}

export interface SearchOutcome {
  hits: SearchHit[];
  provider: string;
}

export interface ResearchOutcome {
  diet: DietGuidance;
  provider: string;
  cached: boolean;
  online: boolean;
}

interface CacheEntry {
  outcome: ResearchOutcome;
  expiresAt: number;
}

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const cache = new Map<string, CacheEntry>();

/** Exposed for tests and for an explicit "refresh" button on the client. */
export function clearDietResearchCache(): void {
  cache.clear();
}

function hasRealLLMKey(): boolean {
  const key = process.env['ANTHROPIC_API_KEY'];
  return Boolean(key && !key.includes('dummy') && key.length >= 20);
}

async function fetchWithTimeout(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit = {},
  timeoutMs = 9000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetcher(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function searchTavily(query: string, fetcher: typeof fetch, key: string): Promise<SearchHit[]> {
  const response = await fetchWithTimeout(
    fetcher,
    'https://api.tavily.com/search',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        query,
        search_depth: 'basic',
        max_results: 5,
        include_answer: true,
        include_raw_content: false,
      }),
    },
    12000,
  );
  if (!response.ok) throw new Error(`Tavily returned ${response.status}`);
  const body = (await response.json()) as {
    answer?: string;
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };
  const hits: SearchHit[] = [];
  if (body.answer) {
    hits.push({ title: 'Search summary', url: 'https://tavily.com', content: body.answer });
  }
  for (const result of body.results ?? []) {
    if (!result.title || !result.url || !result.content) continue;
    hits.push({ title: result.title, url: result.url, content: result.content });
  }
  return hits;
}

async function searchBrave(query: string, fetcher: typeof fetch, key: string): Promise<SearchHit[]> {
  const url = new URL('https://api.search.brave.com/res/v1/web/search');
  url.searchParams.set('q', query);
  url.searchParams.set('count', '5');
  const response = await fetchWithTimeout(
    fetcher,
    url.toString(),
    {
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': key,
      },
    },
    9000,
  );
  if (!response.ok) throw new Error(`Brave returned ${response.status}`);
  const body = (await response.json()) as {
    web?: { results?: Array<{ title?: string; url?: string; description?: string }> };
  };
  return (body.web?.results ?? [])
    .filter((result): result is { title: string; url: string; description: string } =>
      Boolean(result.title && result.url && result.description),
    )
    .map((result) => ({
      title: result.title,
      url: result.url,
      content: result.description,
    }));
}

async function searchWikipedia(query: string, fetcher: typeof fetch): Promise<SearchHit[]> {
  const searchUrl = new URL('https://en.wikipedia.org/w/api.php');
  searchUrl.searchParams.set('action', 'query');
  searchUrl.searchParams.set('list', 'search');
  searchUrl.searchParams.set('srsearch', query);
  searchUrl.searchParams.set('srlimit', '3');
  searchUrl.searchParams.set('format', 'json');
  searchUrl.searchParams.set('origin', '*');

  const response = await fetchWithTimeout(fetcher, searchUrl.toString(), {}, 8000);
  if (!response.ok) throw new Error(`Wikipedia search returned ${response.status}`);
  const body = (await response.json()) as {
    query?: { search?: Array<{ title?: string }> };
  };

  const titles = (body.query?.search ?? [])
    .map((result) => result.title)
    .filter((title): title is string => Boolean(title))
    .slice(0, 3);

  const hits: SearchHit[] = [];
  for (const title of titles) {
    try {
      const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
      const summaryResponse = await fetchWithTimeout(fetcher, summaryUrl, {}, 7000);
      if (!summaryResponse.ok) continue;
      const summary = (await summaryResponse.json()) as {
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!summary.extract) continue;
      hits.push({
        title: summary.title ?? title,
        url: summary.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
        content: summary.extract,
      });
    } catch {
      // One failed summary should not discard the rest of the search.
    }
  }
  return hits;
}

/**
 * Provider order:
 *   1. Tavily (best snippets, needs TAVILY_API_KEY)
 *   2. Brave Search (needs BRAVE_SEARCH_API_KEY)
 *   3. Wikipedia (keyless fallback so the feature works out of the box)
 *
 * Only the diet name is sent to the provider — no account, pantry or health
 * data ever leaves the device for this lookup.
 */
export async function searchDietWeb(
  name: string,
  fetcher: typeof fetch = fetch,
): Promise<SearchOutcome> {
  const query = `${name} diet foods to eat avoid rules`;
  const tavilyKey = process.env['TAVILY_API_KEY'];
  const braveKey = process.env['BRAVE_SEARCH_API_KEY'];

  if (tavilyKey && !tavilyKey.includes('your-')) {
    try {
      const hits = await searchTavily(query, fetcher, tavilyKey);
      if (hits.length > 0) return { hits, provider: 'tavily' };
    } catch (error) {
      console.warn('Tavily diet search failed:', error instanceof Error ? error.message : error);
    }
  }

  if (braveKey && !braveKey.includes('your-')) {
    try {
      const hits = await searchBrave(query, fetcher, braveKey);
      if (hits.length > 0) return { hits, provider: 'brave' };
    } catch (error) {
      console.warn('Brave diet search failed:', error instanceof Error ? error.message : error);
    }
  }

  try {
    const hits = await searchWikipedia(name, fetcher);
    if (hits.length > 0) return { hits, provider: 'wikipedia' };
  } catch (error) {
    console.warn('Wikipedia diet search failed:', error instanceof Error ? error.message : error);
  }

  return { hits: [], provider: 'offline' };
}

const FOOD_TERMS = (() => {
  const terms = new Set<string>();
  for (const ingredient of INGREDIENTS) {
    terms.add(normalizeDietName(ingredient.name));
    for (const alias of ingredient.aliases) terms.add(normalizeDietName(alias));
  }
  return [...terms].filter((term) => term.length >= 3).sort((a, b) => b.length - a.length);
})();

const AVOID_WORDS = ['avoid', 'limit', 'exclude', 'eliminate', 'cut back', 'cut down', 'steer clear', 'not recommended', 'reduce'];
const PREFER_WORDS = ['eat more', 'include', 'rich in', 'focus on', 'emphasize', 'encourage', 'favor', 'favour', 'good source', 'aim for'];

function sentencesFrom(hits: SearchHit[]): string[] {
  return hits
    .flatMap((hit) => `${hit.title}. ${hit.content}`.split(/(?<=[.!?])\s+/))
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 12 && sentence.length <= 500);
}

function foodsIn(text: string): string[] {
  const normalized = ` ${normalizeDietName(text)} `;
  const found: string[] = [];
  for (const term of FOOD_TERMS) {
    if (normalized.includes(` ${term} `) && !found.includes(term)) {
      found.push(term);
      if (found.length >= 12) break;
    }
  }
  return found;
}

/**
 * Deterministic extractor used when no LLM key is configured or the LLM call
 * fails. It is deliberately conservative: it only adds foods that appear in
 * the same sentence as an avoid/prefer cue.
 */
export function extractGuidanceFromSources(name: string, hits: SearchHit[], now = new Date()): DietGuidance {
  const base = buildOfflineDietGuidance(name);
  const excludeIngredients = new Set(base.excludeIngredients);
  const preferIngredients = new Set(base.preferIngredients);
  const rules = new Set(
    [...base.rules].filter(
      (rule) => !/could not verify specific rules|Reconnect and run/i.test(rule),
    ),
  );

  for (const sentence of sentencesFrom(hits)) {
    const lower = sentence.toLowerCase();
    const avoid = AVOID_WORDS.some((word) => lower.includes(word));
    const prefer = PREFER_WORDS.some((word) => lower.includes(word));
    if (!avoid && !prefer) continue;

    const foods = foodsIn(sentence);
    for (const food of foods) {
      if (avoid) excludeIngredients.add(food);
      if (prefer && !avoid) preferIngredients.add(food);
    }

    if (avoid && lower.includes('processed')) {
      for (const food of ['bread', 'pasta', 'noodles', 'mayonnaise', 'pesto', 'dark chocolate']) {
        excludeIngredients.add(food);
      }
    }
    if (avoid && (lower.includes('sodium') || lower.includes('salt'))) {
      for (const food of dietGuidanceFor('dash').excludeIngredients) excludeIngredients.add(food);
    }
    if (avoid && lower.includes('sugar')) {
      for (const food of ['sugar', 'honey', 'maple syrup', 'dark chocolate']) excludeIngredients.add(food);
    }
  }

  const foundSomething = excludeIngredients.size > base.excludeIngredients.length
    || preferIngredients.size > base.preferIngredients.length;

  if (hits.length > 0) {
    rules.add(
      `Researched from ${hits.length} web source${hits.length === 1 ? '' : 's'}; confirm details with a qualified professional for medical diets.`,
    );
  }

  return DietGuidanceSchema.parse({
    ...base,
    slug: dietSlug(name),
    name: name.trim() || base.name,
    summary:
      foundSomething || hits.length > 0
        ? `A custom “${name}” plan built from web research and the TasteChef ingredient knowledge base.`
        : base.summary,
    excludeIngredients: [...excludeIngredients],
    preferIngredients: [...preferIngredients],
    rules: [...rules],
    source: 'web',
    confidence: foundSomething ? 'medium' : base.confidence === 'high' ? 'medium' : 'low',
    sources: hits.slice(0, 5).map((hit) => ({ title: hit.title, url: hit.url })),
    researchedAt: now.toISOString(),
  });
}

const DietLlmSchema = DietGuidanceSchema.pick({
  summary: true,
  excludeIngredients: true,
  excludeTags: true,
  excludeCategories: true,
  excludeAllergens: true,
  excludeAnimals: true,
  preferIngredients: true,
  preferTags: true,
  discourageIngredients: true,
  discourageTags: true,
  rules: true,
  confidence: true,
});

type DietLlmOutput = {
  summary: string;
  excludeIngredients: string[];
  excludeTags: string[];
  excludeCategories: string[];
  excludeAllergens: string[];
  excludeAnimals: string[];
  preferIngredients: string[];
  preferTags: string[];
  discourageIngredients: string[];
  discourageTags: string[];
  rules: string[];
  confidence: 'high' | 'medium' | 'low';
};

async function extractWithLlm(
  name: string,
  hits: SearchHit[],
  base: DietGuidance,
): Promise<DietGuidance | null> {
  if (!hasRealLLMKey()) return null;

  const sourceText = hits
    .map((hit, index) => `[${index + 1}] ${hit.title}\n${hit.content}`)
    .join('\n\n')
    .slice(0, 12000);

  const systemPrompt = `You convert web research about a named diet into strict, practical recipe constraints.
Return only JSON matching the schema. Use lowercase, common food names.

Rules:
- Only include restrictions or preferences that the sources actually support.
- NEVER invent medical advice, calorie targets, or laboratory rules.
- Prefer concrete foods from this vocabulary when possible: ${INGREDIENTS.slice(0, 120).map((item) => item.name).join(', ')}.
- excludeTags may only use: pork, alcohol, processed, added_sugar, refined_carb, high_sodium, saturated_fat, high_fodmap.
- excludeCategories may only use: protein, seafood, vegetable, fruit, grain, legume, dairy, fat, nut, condiment, spice, sweetener, other.
- excludeAllergens may only use: gluten, dairy, egg, peanut, tree_nut, soy, fish, shellfish, sesame.
- excludeAnimals may only use: meat, seafood, dairy, egg, honey.
- If the sources disagree or are vague, set confidence to "low" and keep the lists short.
- Add 2-6 short rules that a recipe writer can follow.`;

  const userPrompt = `Diet name: ${name}

Web research:
${sourceText}

Json shape:
{
  "summary": "one or two sentences",
  "excludeIngredients": ["food"],
  "excludeTags": ["tag"],
  "excludeCategories": ["category"],
  "excludeAllergens": ["allergen"],
  "excludeAnimals": ["animal"],
  "preferIngredients": ["food"],
  "preferTags": ["tag"],
  "discourageIngredients": ["food"],
  "discourageTags": ["tag"],
  "rules": ["rule"],
  "confidence": "high" | "medium" | "low"
}`;

  try {
    const output = await getLLMProvider().generate<DietLlmOutput>({
      systemPrompt,
      userPrompt,
      schema: DietLlmSchema,
      maxTokens: 1400,
    });

    return DietGuidanceSchema.parse({
      ...base,
      slug: dietSlug(name),
      name: name.trim() || base.name,
      summary: output.summary || base.summary,
      excludeIngredients: [...new Set([...base.excludeIngredients, ...output.excludeIngredients])],
      excludeTags: [...new Set([...base.excludeTags, ...output.excludeTags])],
      excludeCategories: [...new Set([...base.excludeCategories, ...output.excludeCategories])],
      excludeAllergens: [...new Set([...base.excludeAllergens, ...output.excludeAllergens])],
      excludeAnimals: [...new Set([...base.excludeAnimals, ...output.excludeAnimals])],
      preferIngredients: [...new Set([...base.preferIngredients, ...output.preferIngredients])],
      preferTags: [...new Set([...base.preferTags, ...output.preferTags])],
      discourageIngredients: [
        ...new Set([...base.discourageIngredients, ...output.discourageIngredients]),
      ],
      discourageTags: [...new Set([...base.discourageTags, ...output.discourageTags])],
      rules: [...new Set([...base.rules, ...output.rules])],
      source: 'web',
      confidence: output.confidence,
      sources: hits.slice(0, 5).map((hit) => ({ title: hit.title, url: hit.url })),
      researchedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.warn('LLM diet extraction failed:', error instanceof Error ? error.message : error);
    return null;
  }
}

/** Researches a free-text diet. Built-in presets never hit the network. */
export async function researchDiet(
  name: string,
  options: { force?: boolean; fetcher?: typeof fetch } = {},
): Promise<ResearchOutcome> {
  const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!cleanName) {
    return {
      diet: buildOfflineDietGuidance('Custom diet'),
      provider: 'offline',
      cached: false,
      online: false,
    };
  }

  const presetId = matchDietPreset(cleanName);
  if (presetId) {
    return {
      diet: dietGuidanceFor(presetId),
      provider: 'builtin',
      cached: true,
      online: true,
    };
  }

  const key = normalizeDietName(cleanName);
  const cached = cache.get(key);
  if (!options.force && cached && cached.expiresAt > Date.now()) {
    return { ...cached.outcome, cached: true };
  }

  const base = buildOfflineDietGuidance(cleanName);
  const search = await searchDietWeb(cleanName, options.fetcher ?? fetch);

  if (search.hits.length === 0) {
    const offline: ResearchOutcome = {
      diet: base,
      provider: 'offline',
      cached: false,
      online: false,
    };
    // Only cache a miss briefly: the next attempt should be able to reach the
    // web as soon as the network returns.
    cache.set(key, { outcome: offline, expiresAt: Date.now() + 2 * 60 * 1000 });
    return offline;
  }

  const llmGuidance = await extractWithLlm(cleanName, search.hits, base);
  const diet = llmGuidance ?? extractGuidanceFromSources(cleanName, search.hits);
  const outcome: ResearchOutcome = {
    diet,
    provider: search.provider,
    cached: false,
    online: true,
  };
  cache.set(key, { outcome, expiresAt: Date.now() + CACHE_TTL_MS });
  return outcome;
}

/** Used by the web client to show the full preset catalogue without a round-trip. */
export function listDietPresets() {
  return DIET_PRESETS;
}
