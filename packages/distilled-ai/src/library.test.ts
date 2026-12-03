import { describe, expect, it } from 'vitest';
import { LIBRARY_TEMPLATES } from './library.js';
import { RECIPE_TEMPLATES } from './recipes.js';

describe('expanded recipe library', () => {
  it('ships more than 1,000 complete recipes', () => {
    expect(RECIPE_TEMPLATES.length).toBeGreaterThan(1000);
    expect(LIBRARY_TEMPLATES.length).toBeGreaterThan(1000);
  });

  it('gives every recipe a unique id and title', () => {
    const ids = new Set(RECIPE_TEMPLATES.map((template) => template.id));
    const titles = new Set(RECIPE_TEMPLATES.map((template) => template.title));
    expect(ids.size).toBe(RECIPE_TEMPLATES.length);
    expect(titles.size).toBe(RECIPE_TEMPLATES.length);
  });

  it('has complete ingredients and method steps in every recipe', () => {
    for (const template of RECIPE_TEMPLATES) {
      expect(template.ingredients.length, template.id).toBeGreaterThanOrEqual(2);
      expect(template.steps.length, template.id).toBeGreaterThanOrEqual(2);
      expect(
        template.steps.every((step) => step.instruction.trim().length > 0),
        template.id,
      ).toBe(true);
      expect(template.title.trim().length, template.id).toBeGreaterThan(0);
      expect(template.mealSlots.length, template.id).toBeGreaterThan(0);
    }
  });

  it('covers every meal slot', () => {
    const slots = new Set(RECIPE_TEMPLATES.flatMap((template) => template.mealSlots));
    expect(slots).toEqual(new Set(['breakfast', 'lunch', 'dinner', 'snack']));
  });

  it('does not leave unresolved template tokens', () => {
    for (const template of RECIPE_TEMPLATES) {
      expect(template.title, template.id).not.toMatch(/\{\w+\}/);
      for (const ingredient of template.ingredients) {
        expect(ingredient.name, template.id).not.toMatch(/\{\w+\}/);
      }
      for (const step of template.steps) {
        expect(step.instruction, template.id).not.toMatch(/\{\w+\}/);
      }
    }
  });
});
