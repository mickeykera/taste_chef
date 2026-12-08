export type LocalAiModelId = 'off' | 'minilm-l6';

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
    id: 'minilm-l6',
    label: 'MiniLM · AI recipe match',
    shortLabel: 'Built-in',
    description:
      'Ships inside the app. Reads your pantry, diet and mood, then puts the library recipes that fit best at the top — entirely on device.',
    size: '~53 MB',
    bundled: true,
  },
];

export function localAiModelInfo(id: LocalAiModelId): LocalAiModelInfo {
  return LOCAL_AI_MODELS.find((model) => model.id === id) ?? LOCAL_AI_MODELS[0]!;
}

export interface LocalAiProgress {
  stage: 'loading' | 'matching';
  /** 0–100 while loading; null when the work is indeterminate. */
  percent: number | null;
  message: string;
}

export interface LocalAiRequest {
  model: Exclude<LocalAiModelId, 'off'>;
  /** One text per worker; the client embeds the user's kitchen query. */
  texts: string[];
}

export interface LocalAiResult {
  vectors: number[][];
  model: Exclude<LocalAiModelId, 'off'>;
  durationMs: number;
}
