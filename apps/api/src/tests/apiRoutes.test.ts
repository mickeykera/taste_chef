import { describe, it, expect } from 'vitest';
import { app } from '../app.js';
import { buildOfflineDietGuidance } from '@tastechef/shared';

describe('API Routes', () => {
  it('GET /health returns status ok', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string; version: string };
    expect(body).toEqual({
      status: 'ok',
      service: 'tastechef-api',
      version: '1.0.0',
    });
  });

  it('GET /unknown-route returns 404', async () => {
    const res = await app.request('/unknown-route');
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Not found');
  });

  it('GET /api/v1/profile without auth returns 401', async () => {
    const res = await app.request('/api/v1/profile');
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/pantry without auth returns 401', async () => {
    const res = await app.request('/api/v1/pantry');
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/taste without auth returns 401', async () => {
    const res = await app.request('/api/v1/taste');
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/recipes/generate without auth returns 401', async () => {
    const res = await app.request('/api/v1/recipes/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meal_slot: 'dinner' }),
    });
    expect(res.status).toBe(401);
  });
});

describe('Diet research routes', () => {
  it('GET /api/v1/diets lists the expanded preset catalogue', async () => {
    const res = await app.request('/api/v1/diets');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Array<{ id: string; label: string }> };
    expect(body.data.length).toBeGreaterThanOrEqual(20);
    expect(body.data.map((preset) => preset.id)).toContain('low_fodmap');
  });

  it('POST /api/v1/diets/research resolves a built-in diet without a network call', async () => {
    const res = await app.request('/api/v1/diets/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Mediterranean diet' }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { slug: string; source: string; confidence: string };
      meta: { provider: string };
    };
    expect(body.data.slug).toBe('mediterranean');
    expect(body.data.source).toBe('builtin');
    expect(body.meta.provider).toBe('builtin');
  });

  it('POST /api/v1/diets/research falls back to offline rules when search is unavailable', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error('offline');
    }) as typeof fetch;

    try {
      const res = await app.request('/api/v1/diets/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'no pork and mushrooms' }),
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        data: { source: string; excludeIngredients: string[] };
        meta: { online: boolean; provider: string };
      };
      expect(body.data.source).toBe('offline');
      expect(body.data.excludeIngredients).toContain('mushrooms');
      expect(body.meta.online).toBe(false);
      expect(body.meta.provider).toBe('offline');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('POST /api/v1/diets/research rejects a missing name', async () => {
    const res = await app.request('/api/v1/diets/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });
});

describe('Diet source extraction', () => {
  it('turns avoid/prefer sentences into structured ingredient rules', async () => {
    const { extractGuidanceFromSources } = await import('../lib/dietResearch.js');
    const guidance = extractGuidanceFromSources('low histamine', [
      {
        title: 'Low histamine diet',
        url: 'https://example.com/low-histamine',
        content:
          'Avoid aged cheese, fermented foods and alcohol. Include fresh meat, rice and most vegetables.',
      },
    ]);

    expect(guidance.source).toBe('web');
    expect(guidance.excludeIngredients).toContain('cheese');
    expect(guidance.preferIngredients).toContain('rice');
    expect(guidance.sources).toHaveLength(1);
    expect(guidance.rules.join(' ')).not.toMatch(/could not verify specific rules/i);
  });
});


describe('Recipe generation with custom diets', () => {
  it('applies a researched custom diet and returns complete recipes', async () => {
    const customDiet = buildOfflineDietGuidance('no chicken and no eggs');
    const res = await app.request('/api/v1/recipes/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer demo-token',
      },
      body: JSON.stringify({
        meal_slot: 'dinner',
        max_time_min: 45,
        servings: 2,
        strictness: 'allow_5',
        custom_diets: [customDiet],
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: {
        recipes: Array<{
          title: string;
          ingredients: Array<{ name: string }>;
          steps: Array<{ instruction: string }>;
        }>;
      };
    };
    expect(body.data.recipes.length).toBeGreaterThan(0);
    for (const recipe of body.data.recipes) {
      const names = recipe.ingredients.map((ingredient) => ingredient.name.toLowerCase()).join(' ');
      expect(names).not.toContain('chicken');
      expect(names).not.toContain('egg');
      expect(recipe.steps.length).toBeGreaterThanOrEqual(2);
      expect(recipe.steps.every((step) => step.instruction.trim().length > 0)).toBe(true);
    }
  });
});
