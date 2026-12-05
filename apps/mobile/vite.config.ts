import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const resolvePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const ORT_RUNTIME_FILES = ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs'];

/**
 * The non-JSEP onnxruntime-web build resolves its WASM runtime dynamically,
 * so Vite cannot discover and copy it. Emit both files next to the worker and
 * serve them from node_modules during dev. Keeping them local means the model
 * still runs offline and never falls back to the jsDelivr copy that
 * @huggingface/transformers configures by default.
 */
function ortWasmRuntime(): Plugin {
  const ortDist = dirname(createRequire(import.meta.url).resolve('onnxruntime-web'));

  return {
    name: 'tastechef-ort-wasm-runtime',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0] ?? '';
        if (!path.startsWith('/ort/')) return next();

        const file = path.slice('/ort/'.length);
        if (!ORT_RUNTIME_FILES.includes(file)) return next();

        response.setHeader(
          'Content-Type',
          file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
        );
        response.end(readFileSync(join(ortDist, file)));
      });
    },
    generateBundle() {
      for (const file of ORT_RUNTIME_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: `assets/${file}`,
          source: readFileSync(join(ortDist, file)),
        });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), ortWasmRuntime()],
  resolve: {
    alias: [
      {
        find: /^@tastechef\/distilled-ai$/,
        replacement: resolvePath('../../packages/distilled-ai/src/index.ts'),
      },
      {
        find: /^@tastechef\/shared$/,
        replacement: resolvePath('../../packages/shared/src/index.ts'),
      },
      {
        // Huawei WebView 99 and several older Android WebViews crash in the
        // JSEP (WebGPU/WebNN) WASM build. TasteChef only uses the plain WASM
        // backend, so point onnxruntime-web at the smaller non-JSEP build.
        find: /^onnxruntime-web$/,
        replacement: 'onnxruntime-web/wasm',
      },
    ],
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: false,
  },
  server: {
    port: 5173,
  },
});
