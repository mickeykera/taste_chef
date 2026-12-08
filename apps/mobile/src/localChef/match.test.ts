import { describe, expect, it } from 'vitest';
import type { RecipeContext } from '@tastechef/distilled-ai';
import { buildMatchQuery, orderByScores, scoreQuantized } from './match.js';

function context(overrides: Partial<RecipeContext> = {}): RecipeContext {
  return {
    mealSlot: 'dinner',
    maxTimeMin: 30,
    servings: 2,
    strictness: 'allow_3',
    mood: 'cosy and spicy',
    profile: {
      dietTypes: ['vegetarian'],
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

describe('on-device recipe match', () => {
  it('describes the pantry, diet, mood and time in the query', () => {
    const query = buildMatchQuery(context());
    expect(query).toContain('dinner');
    expect(query).toContain('30 minutes');
    expect(query).toContain('chicken breast');
    expect(query).toContain('vegetarian');
    expect(query).toContain('cosy and spicy');
  });

  it('humanises diet and strictness ids', () => {
    const query = buildMatchQuery(
      context({
        strictness: 'pantry_only',
        profile: {
          dietTypes: ['low_fodmap'],
          customDiets: [],
          dietGoal: 'eat_healthier',
          calorieTarget: null,
          assumeStaples: true,
        },
      }),
    );
    expect(query).toContain('low fodmap');
    expect(query).toContain('pantry only');
    expect(query).not.toContain('low_fodmap');
  });

  it('scores a normalised query against an int8 vector', () => {
    const query = [0.6, 0.8];
    const same = new Int8Array([Math.round(0.6 * 127), Math.round(0.8 * 127)]);
    const different = new Int8Array([Math.round(-0.8 * 127), Math.round(0.6 * 127)]);

    expect(scoreQuantized(query, same, 127)).toBeCloseTo(1, 2);
    expect(scoreQuantized(query, different, 127)).toBeCloseTo(0, 2);
  });

  it('orders recipes by similarity and keeps library order for ties', () => {
    expect(orderByScores([0.2, 0.9, 0.5])).toEqual([1, 2, 0]);
    expect(orderByScores([0.5, 0.5])).toEqual([0, 1]);
    expect(orderByScores([])).toEqual([]);
  });
});
