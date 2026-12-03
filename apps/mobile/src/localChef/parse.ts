export interface ParsedIngredient {
  name: string;
  quantity: string | null;
  unit: string | null;
}

export interface ParsedLocalRecipe {
  title: string;
  cuisine: string;
  prepTimeMin: number;
  cookTimeMin: number;
  why: string;
  texture: string;
  ingredients: ParsedIngredient[];
  steps: string[];
}

const UNITS = new Set([
  'g',
  'gram',
  'grams',
  'kg',
  'ml',
  'l',
  'litre',
  'liter',
  'oz',
  'lb',
  'cup',
  'cups',
  'tbsp',
  'tablespoon',
  'tablespoons',
  'tsp',
  'teaspoon',
  'teaspoons',
  'piece',
  'pieces',
  'slice',
  'slices',
  'clove',
  'cloves',
  'can',
  'cans',
  'bunch',
  'bunches',
  'handful',
  'handfuls',
  'head',
  'heads',
  'fillet',
  'fillets',
  'sprig',
  'sprigs',
  'pinch',
  'pinches',
  'stalk',
  'stalks',
  'sheet',
  'sheets',
]);

const FRACTIONS: Record<string, string> = {
  '½': '0.5',
  '¼': '0.25',
  '¾': '0.75',
  '⅓': '0.33',
  '⅔': '0.67',
};

function cleanLine(line: string): string {
  return line
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
    .replace(/\*\*/g, '')
    .replace(/^#+\s*/, '')
    .trim();
}

function field(lines: string[], name: string): string {
  const pattern = new RegExp(`^${name}\\s*:\\s*(.+)$`, 'i');
  for (const line of lines) {
    const cleaned = cleanLine(line);
    const match = cleaned.match(pattern);
    if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, '');
  }
  return '';
}

function sectionBounds(lines: string[], names: string[]): [number, number] | null {
  const startPattern = new RegExp(`^(?:${names.join('|')})\\s*:?\\s*$`, 'i');
  const otherPattern = /^(TITLE|CUISINE|PREP|COOK|WHY|TEXTURE|INGREDIENTS|STEPS|METHOD)\s*:/i;
  const start = lines.findIndex((line) => startPattern.test(cleanLine(line)));
  if (start < 0) return null;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (otherPattern.test(cleanLine(lines[index] ?? ''))) {
      end = index;
      break;
    }
  }
  return [start + 1, end];
}

function normaliseQuantity(value: string): string {
  return value
    .replace(/[½¼¾⅓⅔]/g, (token) => FRACTIONS[token] ?? token)
    .replace(/,/g, '.')
    .replace(/\s*[-–]\s*/g, '-')
    .trim();
}

export function parseIngredientLine(raw: string): ParsedIngredient | null {
  let line = cleanLine(raw)
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s+to taste$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!line) return null;

  line = line.replace(/^about\s+/i, '').replace(/^approx\.?\s+/i, '');

  const quantityMatch = line.match(
    /^(\d+(?:[.,/]\d+)?|\d+\s*\/\s*\d+|\d+\s*[-–]\s*\d+|[½¼¾⅓⅔])\s*(.*)$/,
  );
  let quantity: string | null = null;
  let rest = line;

  if (quantityMatch?.[1]) {
    quantity = normaliseQuantity(quantityMatch[1]);
    rest = (quantityMatch[2] ?? '').trim();
  }

  let unit: string | null = null;
  const unitMatch = rest.match(/^([a-zA-Z]+)\.?\s+(.+)$/);
  if (unitMatch?.[1] && UNITS.has(unitMatch[1].toLowerCase())) {
    unit = unitMatch[1].toLowerCase();
    rest = (unitMatch[2] ?? '').trim();
  } else {
    const compactMatch = rest.match(/^([a-zA-Z]+)\.?\s*$/);
    if (compactMatch?.[1] && UNITS.has(compactMatch[1].toLowerCase())) {
      unit = compactMatch[1].toLowerCase();
      rest = '';
    }
  }

  const name = rest
    .replace(/^of\s+/i, '')
    .replace(/^[-–—:]\s*/, '')
    .replace(/[.;,]+$/g, '')
    .trim();

  if (!name || name.length > 80) return null;
  return { name, quantity, unit };
}

function parseJson(text: string): ParsedLocalRecipe | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    const title = typeof value.title === 'string' ? value.title.trim() : '';
    const ingredientsRaw = Array.isArray(value.ingredients) ? value.ingredients : [];
    const stepsRaw = Array.isArray(value.steps) ? value.steps : [];
    if (!title || looksLikePlaceholder(title) || ingredientsRaw.length === 0 || stepsRaw.length === 0) {
      return null;
    }

    const ingredients = ingredientsRaw
      .map((item): ParsedIngredient | null => {
        if (typeof item === 'string') return parseIngredientLine(item);
        if (!item || typeof item !== 'object') return null;
        const record = item as Record<string, unknown>;
        const name = typeof record.name === 'string' ? record.name : '';
        if (!name) return null;
        return {
          name,
          quantity:
            typeof record.quantity === 'string' || typeof record.quantity === 'number'
              ? String(record.quantity)
              : null,
          unit: typeof record.unit === 'string' ? record.unit : null,
        };
      })
      .filter((item): item is ParsedIngredient => Boolean(item));

    const steps = stepsRaw
      .map((step) => {
        if (typeof step === 'string') return cleanLine(step);
        if (!step || typeof step !== 'object') return '';
        const record = step as Record<string, unknown>;
        return typeof record.instruction === 'string' ? record.instruction.trim() : '';
      })
      .filter(Boolean);

    if (ingredients.length === 0 || steps.length === 0) return null;

    return {
      title,
      cuisine: typeof value.cuisine === 'string' ? value.cuisine.trim() : 'Modern',
      prepTimeMin: Number(value.prep_time_min ?? value.prep ?? 5) || 5,
      cookTimeMin: Number(value.cook_time_min ?? value.cook ?? 15) || 15,
      why: typeof value.why_it_fits === 'string' ? value.why_it_fits.trim() : '',
      texture: typeof value.texture_notes === 'string' ? value.texture_notes.trim() : '',
      ingredients,
      steps,
    };
  } catch {
    return null;
  }
}

/**
 * Parses the line format requested by the prompt. It is deliberately tolerant:
 * tiny models forget colons, add markdown and mix numbered/bulleted lists.
 */
/** True when the model echoed a format placeholder instead of writing content. */
function looksLikePlaceholder(value: string): boolean {
  return /<[^>]+>/.test(value) || /\bshort recipe name\b/i.test(value) || /\bone word\b/i.test(value);
}

/**
 * Extracts a numbered method. The prompt ends with "1.", so tiny models often
 * continue with the text of step one and then number the rest themselves.
 */
const STEP_PREFIX = /^\s*(?:(?:step\s*)?\d+\s*[:.)-]|[-*•])\s+/i;
const STEP_HEADER = /^(instructions?|steps?|method|directions|preparation)\s*:?\s*$/i;
const STEP_INTRO =
  /^(here|sure|of course|certainly|absolutely|steps?|instructions?|method)\b/i;

function methodLine(line: string): string {
  return line
    .replace(/^```[a-z]*\s*/i, '')
    .replace(/```$/g, '')
    .replace(/\*\*/g, '')
    .replace(/^#+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseMethodText(text: string): string[] | null {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(methodLine)
    .filter((line) => line.length > 0 && !/^```/.test(line));

  if (lines.length === 0) return null;

  const numbered: string[] = [];
  let firstNumbered = -1;
  for (const [index, line] of lines.entries()) {
    if (!STEP_PREFIX.test(line)) continue;
    if (firstNumbered < 0) firstNumbered = index;
    numbered.push(line.replace(STEP_PREFIX, '').trim());
  }

  let rawSteps: string[];
  if (numbered.length >= 2) {
    // The prompt ends with "1.", so some models write the text of step one
    // before they start numbering at 2. Keep that single leading line.
    const before = lines
      .slice(0, firstNumbered)
      .map((line) => line.replace(STEP_PREFIX, '').trim())
      .filter((line) => line.length > 0 && !STEP_HEADER.test(line) && !STEP_INTRO.test(line));
    rawSteps = before.length === 1 ? [before[0]!, ...numbered] : numbered;
  } else {
    rawSteps = lines;
  }

  const seen = new Set<string>();
  const steps: string[] = [];
  for (const raw of rawSteps) {
    const step = raw.replace(STEP_PREFIX, '').replace(/\s+/g, ' ').trim();
    if (step.length < 4 || STEP_HEADER.test(step) || looksLikePlaceholder(step)) continue;
    if (STEP_INTRO.test(step) && step.length < 40) continue;
    if (/^(note|tip|enjoy)\b/i.test(step) && step.length < 30) continue;
    const key = step.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    steps.push(step);
    if (steps.length === 6) break;
  }

  return steps.length >= 3 ? steps : null;
}

export function parseRecipeText(text: string): ParsedLocalRecipe | null {
  const json = parseJson(text);
  if (json) return json;

  const rawLines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^```/.test(line));

  const lines = rawLines.map(cleanLine);
  const title = field(lines, 'TITLE');
  if (!title || looksLikePlaceholder(title)) return null;

  const ingredientBounds = sectionBounds(rawLines, ['INGREDIENTS', 'INGREDIENT']);
  const stepBounds = sectionBounds(rawLines, ['STEPS', 'METHOD', 'INSTRUCTIONS']);

  let ingredients: ParsedIngredient[] = [];
  if (ingredientBounds) {
    const [start, end] = ingredientBounds;
    ingredients = rawLines
      .slice(start, end)
      .map(parseIngredientLine)
      .filter((item): item is ParsedIngredient => item !== null && !looksLikePlaceholder(item.name));
  }

  let steps: string[] = [];
  if (stepBounds) {
    const [start, end] = stepBounds;
    const rawSteps = rawLines.slice(start, end);
    const numbered = rawSteps
      .filter((line) => /^\s*(?:\d+[.)]|[-*•])\s+/.test(line))
      .map(cleanLine)
      .filter(Boolean);
    steps = (numbered.length > 0 ? numbered : rawSteps.map(cleanLine)).filter(
      (line) => line.length > 3,
    );
  }

  if (ingredients.length < 3 || steps.length < 2) return null;

  const seen = new Set<string>();
  ingredients = ingredients.filter((ingredient) => {
    const key = ingredient.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const prepTimeMin = Number(field(lines, 'PREP')) || 5;
  const cookTimeMin = Number(field(lines, 'COOK')) || 15;
  const cuisine = field(lines, 'CUISINE') || 'Modern';
  const why = field(lines, 'WHY');
  const texture = field(lines, 'TEXTURE');

  return {
    title: title.slice(0, 90),
    cuisine: cuisine.slice(0, 40),
    prepTimeMin: Math.max(1, Math.min(90, Math.round(prepTimeMin))),
    cookTimeMin: Math.max(1, Math.min(180, Math.round(cookTimeMin))),
    why,
    texture,
    ingredients,
    steps: steps.slice(0, 8),
  };
}
