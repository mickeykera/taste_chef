import type {
  LocalAiModelId,
  LocalAiProgress,
  LocalAiResult,
} from './types.js';

type ActiveRequest = {
  id: number;
  onProgress?: (progress: LocalAiProgress) => void;
  resolve: (vectors: number[][]) => void;
  reject: (error: Error) => void;
};

let worker: Worker | null = null;
let workerModel: Exclude<LocalAiModelId, 'off'> | null = null;
let active: ActiveRequest | null = null;
let nextId = 1;

export function isLocalAiSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';
}

function abortError(): Error {
  const error = new Error('On-device AI request cancelled.');
  error.name = 'AbortError';
  return error;
}

function releaseWorker(): void {
  if (worker) {
    worker.terminate();
    worker = null;
    workerModel = null;
  }
}

function failActive(error: Error): void {
  const request = active;
  active = null;
  request?.reject(error);
}

export function cancelLocalAi(): void {
  releaseWorker();
  failActive(abortError());
}

function ensureWorker(model: Exclude<LocalAiModelId, 'off'>): Worker {
  if (worker && workerModel === model) return worker;
  if (worker) {
    worker.terminate();
    worker = null;
    failActive(abortError());
  }

  workerModel = model;
  const instance = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
    name: 'tastechef-local-chef',
  });

  instance.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as {
      type?: string;
      id?: number;
      stage?: LocalAiProgress['stage'];
      percent?: number | null;
      message?: string;
      vectors?: number[][];
      model?: Exclude<LocalAiModelId, 'off'>;
      durationMs?: number;
    };

    if (!active || data.id !== active.id) return;

    if (data.type === 'progress' && data.stage && data.message) {
      active.onProgress?.({
        stage: data.stage,
        percent: typeof data.percent === 'number' ? data.percent : null,
        message: data.message,
      });
      return;
    }

    if (data.type === 'done' && Array.isArray(data.vectors)) {
      const request = active;
      active = null;
      request.resolve(data.vectors);
      // The model is the largest allocation in the renderer. Ending the worker
      // after every text returns the WebAssembly memory instead of growing the
      // heap with each embedding, which crashed 32-bit Android WebViews.
      releaseWorker();
      return;
    }

    if (data.type === 'error') {
      failActive(new Error(data.message || 'The on-device AI stopped unexpectedly.'));
      releaseWorker();
    }
  });

  instance.addEventListener('error', (event) => {
    failActive(
      new Error(
        event.message ||
          'The on-device AI could not start in this browser. The recipe library still works.',
      ),
    );
    releaseWorker();
  });

  worker = instance;
  return instance;
}

function embedOne(
  model: Exclude<LocalAiModelId, 'off'>,
  text: string,
  signal: AbortSignal | undefined,
  onProgress: ((progress: LocalAiProgress) => void) | undefined,
): Promise<number[]> {
  if (signal?.aborted) return Promise.reject(abortError());

  const instance = ensureWorker(model);
  const id = nextId;
  nextId += 1;

  return new Promise<number[]>((resolve, reject) => {
    const onAbort = () => cancelLocalAi();
    signal?.addEventListener('abort', onAbort, { once: true });

    const finish = (callback: () => void) => {
      signal?.removeEventListener('abort', onAbort);
      callback();
    };

    active = {
      id,
      onProgress,
      resolve: (vectors) => finish(() => resolve(vectors[0] ?? [])),
      reject: (error) => finish(() => reject(error)),
    };

    instance.postMessage({
      type: 'embed',
      id,
      model,
      texts: [text],
    });
  });
}

export interface EmbedLocalTextsOptions {
  model: Exclude<LocalAiModelId, 'off'>;
  texts: string[];
  signal?: AbortSignal;
  onProgress?: (progress: LocalAiProgress) => void;
}

/**
 * Embeds the texts one at a time, each in its own short-lived worker.
 *
 * A single worker kept the ONNX session and its WebAssembly heap alive between
 * texts. On a 32-bit Huawei WebView the renderer died during the third
 * embedding. Starting a fresh worker per text keeps the peak at one model load
 * and hands the memory back as soon as the vector arrives. It costs a model
 * reload per text, which is about a second on the devices we target.
 */
export async function embedLocalTexts(options: EmbedLocalTextsOptions): Promise<LocalAiResult> {
  if (!isLocalAiSupported()) {
    throw new Error('This browser cannot run the on-device AI. The recipe library still works.');
  }

  if (options.texts.length === 0) {
    throw new Error('There is nothing to match.');
  }

  if (options.signal?.aborted) throw abortError();

  const started = Date.now();
  const vectors: number[][] = [];
  const total = options.texts.length;

  for (let index = 0; index < total; index += 1) {
    if (options.signal?.aborted) throw abortError();

    options.onProgress?.({
      stage: 'loading',
      percent: Math.round((index / total) * 100),
      message:
        index === 0
          ? 'Loading the on-device AI…'
          : `Loading the AI for recipe ${index} of ${total - 1}…`,
    });

    const vector = await embedOne(
      options.model,
      options.texts[index]!,
      options.signal,
      (progress) => {
        // The worker reports its own load percentage. When it starts on the
        // recipe side, keep the user-facing count moving.
        options.onProgress?.(progress);
      },
    );

    if (vector.length === 0) {
      throw new Error('The on-device AI returned an empty comparison.');
    }
    vectors.push(vector);

    options.onProgress?.({
      stage: 'matching',
      percent: Math.round(((index + 1) / total) * 100),
      message:
        index === 0
          ? 'Matching your kitchen to the library…'
          : `Matching recipe ${index} of ${total - 1}…`,
    });
  }

  return {
    vectors,
    model: options.model,
    durationMs: Date.now() - started,
  };
}
