#!/usr/bin/env node
/**
 * Downloads the small on-device model that ships inside the TasteChef app.
 *
 * The model is a sentence embedder, not a text generator: it turns the user's
 * pantry, diet and mood into a vector, and the app uses it to put the library
 * recipes that fit best at the top. At ~52 MB it loads comfortably in the
 * 32-bit Android WebViews that cannot hold a generative language model.
 *
 * The files live in `apps/mobile/public/models/` (git-ignored) and are copied
 * into the web build, then into the Capacitor Android/iOS projects. Keeping
 * the fetch out of git means the repository stays small while release builds
 * remain fully offline.
 *
 * Usage:
 *   node scripts/fetch-local-model.mjs            # download if missing
 *   node scripts/fetch-local-model.mjs --force    # re-download everything
 *   node scripts/fetch-local-model.mjs --check    # verify without downloading
 */

import { createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const destination = join(root, 'apps/mobile/public/models/all-minilm-l6-v2');
const repo = 'Xenova/all-MiniLM-L6-v2';
const baseUrl = `https://huggingface.co/${repo}/resolve/main`;

const FILES = [
  { path: 'config.json', size: 650 },
  { path: 'tokenizer.json', size: 711661 },
  { path: 'tokenizer_config.json', size: 366 },
  { path: 'special_tokens_map.json', size: 125 },
  { path: 'onnx/model_q4.onnx', size: 54578772 },
];

const args = new Set(process.argv.slice(2));
const force = args.has('--force');
const checkOnly = args.has('--check');

// Cached CI directories can still hold models from earlier releases. Removing
// them keeps the APK/IPA small and stops Vite from copying unused runtimes.
const OBSOLETE = [
  join(destination, 'onnx/model.onnx'),
  join(destination, 'onnx/model_quantized.onnx'),
  join(destination, 'onnx/model_fp16.onnx'),
  join(destination, 'onnx/model_int8.onnx'),
  join(destination, 'onnx/model_uint8.onnx'),
  join(destination, 'onnx/model_q4f16.onnx'),
  join(destination, 'onnx/model_bnb4.onnx'),
  join(root, 'apps/mobile/public/models/smollm2-135m'),
  join(root, 'apps/mobile/public/models/smollm2-360m'),
];

async function pruneObsolete() {
  await Promise.all(OBSOLETE.map((path) => rm(path, { recursive: true, force: true })));
}

function formatMb(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function fileSize(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
}

async function download(file) {
  const target = join(destination, file.path);
  await mkdir(dirname(target), { recursive: true });

  const response = await fetch(`${baseUrl}/${file.path}`, { redirect: 'follow' });
  if (!response.ok || !response.body) {
    throw new Error(`GET ${file.path} failed with ${response.status} ${response.statusText}`);
  }

  const total = Number(response.headers.get('content-length')) || file.size;
  let received = 0;
  let lastPercent = -1;

  const body = Readable.fromWeb(response.body);
  body.on('data', (chunk) => {
    received += chunk.length;
    const percent = total > 0 ? Math.floor((received / total) * 100) : 0;
    if (percent >= lastPercent + 5) {
      lastPercent = percent;
      process.stdout.write(`\r  ${file.path} … ${percent}% (${formatMb(received)})`);
    }
  });

  await pipeline(body, createWriteStream(target));
  process.stdout.write('\n');

  const written = await fileSize(target);
  if (written < file.size * 0.9) {
    throw new Error(`${file.path} is only ${formatMb(written)}; expected about ${formatMb(file.size)}`);
  }
}

async function main() {
  if (!checkOnly) await pruneObsolete();
  let missing = 0;

  for (const file of FILES) {
    const target = join(destination, file.path);
    const existing = await fileSize(target);

    if (!force && existing >= file.size * 0.9) {
      console.log(`✓ ${file.path} (${formatMb(existing)})`);
      continue;
    }

    missing += 1;
    if (checkOnly) {
      console.error(`✗ ${file.path} is missing or incomplete`);
      continue;
    }

    if (existing > 0) await rm(target, { force: true });
    console.log(`↓ ${file.path} (${formatMb(file.size)})`);
    await download(file);
  }

  if (missing > 0 && checkOnly) {
    console.error(
      '\nRun `pnpm model:fetch` before packaging the Android or iOS app. The recipe library still works without it.',
    );
    process.exit(1);
  }

  console.log(`\nModel ready in ${destination}`);
}

main().catch((error) => {
  console.error(`\nModel download failed: ${error.message}`);
  process.exit(1);
});
