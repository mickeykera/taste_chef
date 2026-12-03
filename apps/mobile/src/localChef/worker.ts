import { env, pipeline, TextStreamer } from '@huggingface/transformers';
import type { LocalAiModelId, LocalAiRequest } from './types.js';

type ModelId = Exclude<LocalAiModelId, 'off'>;

interface ModelConfig {
  repo: string;
  dtype: 'q8' | 'q4';
  remote: boolean;
  label: string;
}

const MODELS: Record<ModelId, ModelConfig> = {
  'smollm-135m': {
    repo: 'smollm2-135m',
    dtype: 'q8',
    remote: false,
    label: 'SmolLM2 135M',
  },
  'smollm-360m': {
    repo: 'HuggingFaceTB/SmolLM2-360M-Instruct',
    dtype: 'q4',
    remote: true,
    label: 'SmolLM2 360M',
  },
};

type TextGenerator = (
  input: unknown,
  options?: Record<string, unknown>,
) => Promise<unknown>;

let generator: (TextGenerator & { tokenizer?: unknown }) | null = null;
let loadedModel: ModelId | null = null;

function post(message: Record<string, unknown>): void {
  globalThis.postMessage(message);
}

function progressMessage(info: {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}): string {
  if (info.status === 'initiate') {
    return info.file ? `Opening ${info.file}…` : 'Opening the model…';
  }
  if (info.status === 'download') {
    return info.file ? `Downloading ${info.file}…` : 'Downloading the model…';
  }
  if (info.status === 'progress') {
    const percent = typeof info.progress === 'number' ? Math.round(info.progress) : null;
    return percent === null ? 'Preparing the model…' : `Loading the model… ${percent}%`;
  }
  if (info.status === 'done') return 'Finishing model load…';
  return 'Preparing the model…';
}

async function loadModel(model: ModelId, requestId: number): Promise<TextGenerator> {
  if (generator && loadedModel === model) return generator;

  if (generator && typeof (generator as { dispose?: () => Promise<void> }).dispose === 'function') {
    try {
      await (generator as unknown as { dispose: () => Promise<void> }).dispose();
    } catch {
      // A failed dispose should not stop the new model from loading.
    }
  }
  generator = null;
  loadedModel = null;

  const config = MODELS[model];
  env.useBrowserCache = true;
  env.allowLocalModels = !config.remote;
  env.allowRemoteModels = config.remote;
  env.remoteHost = 'https://huggingface.co/';
  env.localModelPath = new URL('models/', globalThis.location.origin + '/').href;

  post({
    type: 'progress',
    id: requestId,
    stage: 'loading',
    percent: config.remote ? 0 : null,
    message: config.remote
      ? `Downloading ${config.label} once (about 390 MB)…`
      : `Loading ${config.label} on device…`,
  });

  const pipe = await pipeline('text-generation', config.repo, {
    device: 'wasm',
    dtype: config.dtype,
    progress_callback: (info: {
      status?: string;
      file?: string;
      progress?: number;
      loaded?: number;
      total?: number;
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

  generator = pipe as unknown as TextGenerator & { tokenizer?: unknown };
  loadedModel = model;
  post({
    type: 'progress',
    id: requestId,
    stage: 'writing',
    percent: null,
    message: 'Writing on this device…',
  });
  return generator;
}

function extractText(output: unknown): string {
  const first = Array.isArray(output) ? output[0] : output;
  if (!first || typeof first !== 'object') return String(first ?? '');
  const generated = (first as { generated_text?: unknown }).generated_text;
  if (typeof generated === 'string') return generated;
  if (Array.isArray(generated)) {
    for (let index = generated.length - 1; index >= 0; index -= 1) {
      const message = generated[index] as { role?: string; content?: unknown };
      if (message?.role === 'assistant' && typeof message.content === 'string') {
        return message.content;
      }
    }
    const last = generated[generated.length - 1] as { content?: unknown };
    if (typeof last?.content === 'string') return last.content;
  }
  return '';
}

async function run(request: LocalAiRequest & { id: number }): Promise<void> {
  const started = Date.now();
  const model = request.model;

  try {
    const pipe = await loadModel(model, request.id);
    const streamer = new TextStreamer(
      (pipe as unknown as { tokenizer: ConstructorParameters<typeof TextStreamer>[0] }).tokenizer,
      {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (text: string) => {
        if (text) post({ type: 'token', id: request.id, text });
      },
    });

    // Method mode continues the raw line format; the tiny 135M model drifts
    // into essays when the chat template is used. Full recipes keep the chat
    // template because the larger model handles it better.
    const input = request.chat
      ? [{ role: 'user' as const, content: request.prompt }]
      : request.prompt;
    const output = await pipe(input, {
      max_new_tokens: request.maxNewTokens ?? 360,
      do_sample: request.doSample ?? true,
      temperature: 0.35,
      top_p: 0.9,
      repetition_penalty: 1.08,
      return_full_text: false,
      streamer,
    });

    const text = extractText(output);
    if (!text.trim()) {
      post({
        type: 'error',
        id: request.id,
        message: 'The local model returned an empty recipe. The library recipes are still ready.',
      });
      return;
    }

    post({
      type: 'done',
      id: request.id,
      text,
      model,
      durationMs: Date.now() - started,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const friendly = /fetch|Failed to fetch|NetworkError|404|not found/i.test(message)
      ? model === 'smollm-135m'
        ? 'The built-in model is missing from this build. Run the model fetch step before packaging, or keep using the recipe library.'
        : 'The larger model could not download. Check your connection and try again; the recipe library still works offline.'
      : `The local model stopped: ${message}`;
    post({ type: 'error', id: request.id, message: friendly });
  }
}

globalThis.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as (LocalAiRequest & { id: number; type?: string }) | null;
  if (!data || data.type === 'cancel' || typeof data.prompt !== 'string') return;
  void run(data);
});
