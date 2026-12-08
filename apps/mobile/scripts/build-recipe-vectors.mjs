import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';
import { RECIPE_TEMPLATES, buildTemplateText } from '@tastechef/distilled-ai';

/**
 * Precomputes the recipe side of the on-device match.
 *
 * The phone only embeds the user's query. Loading the 53 MB q4 model four or
 * five times in one renderer exhausts a 32-bit Android WebView, so the library
 * vectors are built here and shipped as a small int8 table. Run this after
 * changing `library.ts` or `recipes.ts`:
 *
 *   pnpm --filter @tastechef/mobile model:vectors
 */

const here = dirname(fileURLToPath(import.meta.url));
const mobileRoot = dirname(here);
const modelDir = join(mobileRoot, 'public', 'models', 'all-minilm-l6-v2');
const outputDir = join(mobileRoot, 'public', 'ai');
const outputFile = join(outputDir, 'recipe-vectors.json');
const DIMS = 384;
const SCALE = 127;
const BATCH = 16;

const templates = RECIPE_TEMPLATES;
const texts = templates.map(buildTemplateText);

console.log(`Embedding ${templates.length} library templates…`);

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.useBrowserCache = false;
env.localModelPath = `${join(modelDir, '..')}/`;

const pipe = await pipeline('feature-extraction', 'all-minilm-l6-v2', {
  dtype: 'q4',
  device: 'cpu',
  session_options: {
    enableCpuMemArena: false,
    enableMemPattern: false,
    executionMode: 'sequential',
  },
});

const vectors = new Map();
for (let start = 0; start < texts.length; start += BATCH) {
  const batch = texts.slice(start, start + BATCH);
  const output = await pipe(batch, { pooling: 'mean', normalize: true });
  const rows = output.tolist();

  for (let index = 0; index < batch.length; index += 1) {
    const template = templates[start + index];
    const vector = Array.isArray(rows[index]) ? rows[index] : rows;
    if (!template || !Array.isArray(vector) || vector.length !== DIMS) {
      throw new Error(`Unexpected embedding for template ${start + index}`);
    }

    const quantised = new Int8Array(DIMS);
    for (let dim = 0; dim < DIMS; dim += 1) {
      quantised[dim] = Math.max(-127, Math.min(127, Math.round(vector[dim] * SCALE)));
    }
    vectors.set(template.id, Buffer.from(quantised.buffer).toString('base64'));
  }

  if ((start / BATCH) % 8 === 0 || start + BATCH >= texts.length) {
    console.log(`  ${Math.min(start + BATCH, texts.length)} / ${texts.length}`);
  }
}

const payload = {
  model: 'all-minilm-l6-v2',
  dtype: 'q4',
  dims: DIMS,
  scale: SCALE,
  count: vectors.size,
  vectors: Object.fromEntries(vectors),
};

mkdirSync(outputDir, { recursive: true });
writeFileSync(outputFile, JSON.stringify(payload));
console.log(`Wrote ${outputFile} (${vectors.size} vectors)`);

// A quick sanity check so a broken library does not ship silently.
const sampleQuery =
  'Meal: dinner. Time: 30 minutes. Mood or craving: cosy and spicy. Pantry: chicken breast, broccoli, white rice, garlic, lemon. Diet: omnivore. Goal: eat healthier.';
const queryOutput = await pipe(sampleQuery, { pooling: 'mean', normalize: true });
const queryVector = queryOutput.tolist();
const query = Array.isArray(queryVector[0]) ? queryVector[0] : queryVector;

const scored = templates
  .map((template, index) => {
    const encoded = vectors.get(template.id);
    const bytes = Buffer.from(encoded, 'base64');
    let score = 0;
    for (let dim = 0; dim < DIMS; dim += 1) {
      score += query[dim] * ((bytes[dim] > 127 ? bytes[dim] - 256 : bytes[dim]) / SCALE);
    }
    return { title: template.title, index, score };
  })
  .sort((a, b) => b.score - a.score);

console.log('Sample top matches:');
for (const entry of scored.slice(0, 6)) {
  console.log(`  ${entry.score.toFixed(3)}  ${entry.title}`);
}
