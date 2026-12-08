/**
 * The text the on-device embedder sees for a library template.
 *
 * It is deliberately built from the template's stable fields (title, cuisine,
 * ingredients, description, tags) rather than a generated recipe, because the
 * vectors are precomputed at build time. The recipe engine can later swap an
 * ingredient for a diet, but the dish itself keeps the same meaning.
 */
export function buildTemplateText(template: {
  title: string;
  cuisine: string;
  description?: string;
  textureNotes?: string;
  moodTags?: string[];
  mealSlots?: string[];
  ingredients?: Array<{ name: string }>;
  techniques?: string[];
}): string {
  const ingredients = (template.ingredients ?? []).map((ingredient) => ingredient.name).join(', ');
  return [
    template.title,
    `Cuisine: ${template.cuisine}.`,
    template.mealSlots && template.mealSlots.length > 0
      ? `Meal: ${template.mealSlots.join(', ')}.`
      : '',
    ingredients ? `Ingredients: ${ingredients}.` : '',
    template.description ? template.description : '',
    template.textureNotes ? `Texture: ${template.textureNotes}` : '',
    template.techniques && template.techniques.length > 0
      ? `Techniques: ${template.techniques.join(', ')}.`
      : '',
    template.moodTags && template.moodTags.length > 0
      ? `Tags: ${template.moodTags.join(', ')}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
