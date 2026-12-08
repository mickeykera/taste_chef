import { env, pipeline } from '@huggingface/transformers';
import type { LocalAiModelId, LocalAiRequest } from './types.js';

type ModelId = Exclude<LocalAiModelId, 'off'>;

interface ModelConfig {
  repo: string;
  dtype: 'q4';
  label: string;
}

const MODELS: Record<ModelId, ModelConfig> = {
  'minilm-l6': {
    repo: 'all-minilm-l6-v2',
    dtype: 'q4',
    label: 'MiniLM',
  },
};

interface EmbeddingTensor {
  tolist: () => number[] | number[][];
}

type FeatureExtractor = (
  input: string | string[],
  options?: Record<string, unknown>,
) => Promise<EmbeddingTensor>;

let extractor: FeatureExtractor | null = null;
let loadedModel: ModelId | null = null;

function post(message: Record<string, unknown>): void {
  globalThis.postMessage(message);
}

function progressMessage(info: {
  status?: string;
  file?: string;
  progress?: number;
}): string {
  if (info.status === 'initiate') {
    return info.file ? `Opening ${info.file}…` : 'Opening the AI model…';
  }
  if (info.status === 'download') {
    return info.file ? `Loading ${info.file}…` : 'Loading the AI model…';
  }
  if (info.status === 'progress') {
    const percent = typeof info.progress === 'number' ? Math.round(info.progress) : null;
    return percent === null ? 'Preparing the AI model…' : `Loading the AI model… ${percent}%`;
  }
  if (info.status === 'done') return 'Finishing the AI model…';
  return 'Preparing the AI model…';
}

async function disposeExtractor(): Promise<void> {
  if (extractor && typeof (extractor as { dispose?: () => Promise<void> }).dispose === 'function') {
    try {
      await (extractor as unknown as { dispose: () => Promise<void> }).dispose();
    } catch {
      // A failed dispose should not stop the next run from loading.
    }
  }
  extractor = null;
  loadedModel = null;
}

async function loadModel(model: ModelId, requestId: number): Promise<FeatureExtractor> {
  if (extractor && loadedModel === model) return extractor;

  await disposeExtractor();

  const config = MODELS[model];
  // The model is served from the app itself, so caching it only keeps a second
  // copy in the WebView's storage. The library recipe vectors are bundled.
  env.useBrowserCache = false;
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.localModelPath = new URL('models/', globalThis.location.origin + '/').href;

  // A single WASM thread avoids the thread-pool startup path that older
  // Android WebViews handle badly.
  const onnx = env.backends.onnx as {
    wasm?: {
      numThreads?: number;
      proxy?: boolean;
      wasmPaths?: { wasm?: string; mjs?: string } | string;
    };
  };
  if (onnx.wasm) {
    onnx.wasm.numThreads = 1;
    onnx.wasm.proxy = false;

    // Vite emits the plain (non-JSEP) runtime beside the worker chunk. Point
    // ONNX Runtime there so a packaged build never reaches for the CDN.
    // `self.location` (not import.meta.url) keeps Vite from treating the
    // directory as an asset and emitting the worker's source module.
    const runtimeBase = import.meta.env.DEV ? '/ort/' : new URL('.', self.location.href).href;
    onnx.wasm.wasmPaths = {
      wasm: `${runtimeBase}ort-wasm-simd-threaded.wasm`,
      mjs: `${runtimeBase}ort-wasm-simd-threaded.mjs`,
    };
  }

  post({
    type: 'progress',
    id: requestId,
    stage: 'loading',
    percent: null,
    message: `Loading ${config.label} on device…`,
  });

  const pipe = await pipeline('feature-extraction', config.repo, {
    device: 'wasm',
    dtype: config.dtype,
    // Keep ONNX Runtime's peak low. The embedder is small, but older 32-bit
    // WebViews are sensitive to allocator overhead, so avoid the arena and
    // memory pattern and run a single thread.
    session_options: {
      enableCpuMemArena: false,
      enableMemPattern: false,
      executionMode: 'sequential',
      graphOptimizationLevel: 'basic',
      intraOpNumThreads: 1,
      interOpNumThreads: 1,
    },
    progress_callback: (info: {
      status?: string;
      file?: string;
      progress?: number;
    }) => {
      post({
        type: 'progress',
        id: requestId,
        stage: 'loading',
        percent:
          typeof info.progress === 'number'
            ? Math.max(0, Math.min(100, Math.round(info.progress)))
            : null,
        message: progressMessage(info),
      });
    },
  });

  extractor = pipe as unknown as FeatureExtractor;
  loadedModel = model;
  post({
    type: 'progress',
    id: requestId,
    stage: 'matching',
    percent: null,
    message: 'Matching the library to your kitchen…',
  });
  return extractor;
}

async function run(request: LocalAiRequest & { id: number }): Promise<void> {
  const started = Date.now();
  const model = request.model;

  try {
    const pipe = await loadModel(model, request.id);
    // Mean-pool the token embeddings into one vector and normalise it, so a
    // dot product is the cosine similarity. The client sends one text per
    // worker so the renderer never holds more than one model session.
    const output = await pipe(request.texts[0]!, { pooling: 'mean', normalize: true });
    const raw = output.tolist();
    const vector = (Array.isArray(raw[0]) ? raw[0] : raw) as number[];

    // The worker is terminated as soon as this result is posted, so there is
    // no need to dispose the session here; ending the worker returns the whole
    // WebAssembly heap to the renderer.
    post({
      type: 'done',
      id: request.id,
      vectors: [vector],
      model,
      durationMs: Date.now() - started,
    });
  } catch (error) {
    await disposeExtractor();
    const message = error instanceof Error ? error.message : String(error);
    const friendly = /fetch|Failed to fetch|NetworkError|404|not found/i.test(message)
      ? 'The on-device AI model is missing from this build. Run the model fetch step before packaging, or keep using the recipe library.'
      : `The on-device AI stopped: ${message}`;
    post({ type: 'error', id: request.id, message: friendly });
  }
}

globalThis.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as (LocalAiRequest & { id: number; type?: string }) | null;
  if (!data || data.type === 'cancel' || !Array.isArray(data.texts)) return;
  void run(data);
});
