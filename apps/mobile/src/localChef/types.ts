export type LocalAiModelId = 'off' | 'smollm-135m' | 'smollm-360m';

export interface LocalAiModelInfo {
  id: LocalAiModelId;
  label: string;
  shortLabel: string;
  description: string;
  size: string;
  bundled: boolean;
}

export const LOCAL_AI_MODELS: LocalAiModelInfo[] = [
  {
    id: 'off',
    label: 'Library only',
    shortLabel: 'Off',
    description: 'Use the 1,000+ recipe library. Fastest and lightest on battery.',
    size: '0 MB',
    bundled: true,
  },
  {
    id: 'smollm-135m',
    label: 'SmolLM2 135M · AI method',
    shortLabel: 'Built-in',
    description:
      'Ships inside the app. Rewrites the method for your top recipe from your pantry, diet and mood, entirely on device.',
    size: '~137 MB',
    bundled: true,
  },
  {
    id: 'smollm-360m',
    label: 'SmolLM2 360M · AI chef',
    shortLabel: 'Experimental',
    description:
      'A stronger writer that invents a whole extra recipe. Downloads once, runs offline, and can take several minutes on a phone.',
    size: '~390 MB',
    bundled: false,
  },
];

export function localAiModelInfo(id: LocalAiModelId): LocalAiModelInfo {
  return LOCAL_AI_MODELS.find((model) => model.id === id) ?? LOCAL_AI_MODELS[0]!;
}

export interface LocalAiProgress {
  stage: 'loading' | 'writing';
  /** 0–100 while downloading or loading; null when the work is indeterminate. */
  percent: number | null;
  message: string;
}

export interface LocalAiRequest {
  model: Exclude<LocalAiModelId, 'off'>;
  prompt: string;
  maxNewTokens?: number;
  /** Method mode uses greedy decoding; full recipes use light sampling. */
  doSample?: boolean;
  /** Use the instruct chat template instead of raw continuation. */
  chat?: boolean;
}

export interface LocalAiResult {
  text: string;
  model: Exclude<LocalAiModelId, 'off'>;
  durationMs: number;
}
