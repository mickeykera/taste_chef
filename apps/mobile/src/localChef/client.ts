import type {
  LocalAiModelId,
  LocalAiProgress,
  LocalAiResult,
} from './types.js';

type ActiveRequest = {
  id: number;
  onProgress?: (progress: LocalAiProgress) => void;
  onToken?: (text: string) => void;
  resolve: (result: LocalAiResult) => void;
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
  const error = new Error('Local AI request cancelled.');
  error.name = 'AbortError';
  return error;
}

function failActive(error: Error): void {
  const request = active;
  active = null;
  request?.reject(error);
}

export function cancelLocalAi(): void {
  if (worker) {
    worker.terminate();
    worker = null;
    workerModel = null;
  }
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
      text?: string;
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

    if (data.type === 'token' && data.text) {
      active.onToken?.(data.text);
      return;
    }

    if (data.type === 'done' && typeof data.text === 'string') {
      const request = active;
      active = null;
      request.resolve({
        text: data.text,
        model: data.model ?? model,
        durationMs: data.durationMs ?? 0,
      });
      return;
    }

    if (data.type === 'error') {
      failActive(new Error(data.message || 'The local model stopped unexpectedly.'));
    }
  });

  instance.addEventListener('error', (event) => {
    failActive(
      new Error(
        event.message ||
          'The on-device model could not start in this browser. The recipe library still works.',
      ),
    );
    worker?.terminate();
    worker = null;
    workerModel = null;
  });

  worker = instance;
  return instance;
}

export interface RunLocalModelOptions {
  model: Exclude<LocalAiModelId, 'off'>;
  prompt: string;
  maxNewTokens?: number;
  doSample?: boolean;
  chat?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: LocalAiProgress) => void;
  onToken?: (text: string) => void;
}

export function runLocalModel(options: RunLocalModelOptions): Promise<LocalAiResult> {
  if (!isLocalAiSupported()) {
    return Promise.reject(
      new Error('This browser cannot run the on-device model. The recipe library still works.'),
    );
  }

  if (options.signal?.aborted) return Promise.reject(abortError());

  const instance = ensureWorker(options.model);
  const id = nextId;
  nextId += 1;

  return new Promise<LocalAiResult>((resolve, reject) => {
    active = {
      id,
      onProgress: options.onProgress,
      onToken: options.onToken,
      resolve,
      reject,
    };

    const onAbort = () => cancelLocalAi();
    options.signal?.addEventListener('abort', onAbort, { once: true });

    const finish = (callback: () => void) => {
      options.signal?.removeEventListener('abort', onAbort);
      callback();
    };

    const originalResolve = resolve;
    const originalReject = reject;
    active.resolve = (result) => finish(() => originalResolve(result));
    active.reject = (error) => finish(() => originalReject(error));

    instance.postMessage({
      type: 'generate',
      id,
      model: options.model,
      prompt: options.prompt,
      maxNewTokens: options.maxNewTokens,
      doSample: options.doSample,
      chat: options.chat,
    });
  });
}
