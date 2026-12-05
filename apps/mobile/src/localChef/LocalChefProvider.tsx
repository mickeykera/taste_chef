import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { DistilledRecipe, RecipeContext } from '@tastechef/distilled-ai';
import { newId, useStore, type RecipeRecord } from '../state';
import { cancelLocalAi, isLocalAiSupported } from './client';
import { generateLocalMethod, generateLocalRecipe } from './index';
import type { LocalAiModelId, LocalAiProgress } from './types';

interface LocalChefRunOptions {
  model: Exclude<LocalAiModelId, 'off'>;
  context: RecipeContext;
  base: DistilledRecipe;
  /** The library shortlist this AI run belongs to. */
  records: RecipeRecord[];
}

interface LocalChefValue {
  supported: boolean;
  running: boolean;
  progress: LocalAiProgress | null;
  error: string | null;
  chars: number;
  open: boolean;
  note: string | null;
  start: (options: LocalChefRunOptions) => void;
  retry: () => void;
  dismiss: () => void;
  /** Clears a finished/failed run's message without touching an active run. */
  reset: () => void;
}

const LocalChefContext = createContext<LocalChefValue | null>(null);

/**
 * Owns the on-device model run above the screen tree.
 *
 * The worker used to be cancelled when GenerateScreen unmounted, so switching
 * to Pantry or Taste stopped a load that was already underway. Keeping the run
 * here lets it finish while the user moves around the app, and the progress
 * card is still there when they return.
 */
export function LocalChefProvider({ children }: { children: ReactNode }) {
  const { setGenerated } = useStore();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<LocalAiProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chars, setChars] = useState(0);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const lastRunRef = useRef<LocalChefRunOptions | null>(null);

  const start = useCallback(
    (options: LocalChefRunOptions) => {
      const runId = runIdRef.current + 1;
      runIdRef.current = runId;
      abortRef.current?.abort();
      abortRef.current = null;
      lastRunRef.current = options;

      setRunning(true);
      setProgress(null);
      setError(null);
      setChars(0);
      setOpen(false);
      setNote(null);

      if (!isLocalAiSupported() || !options.base) {
        setRunning(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      const common = {
        signal: controller.signal,
        onProgress: (next: LocalAiProgress) => {
          if (runIdRef.current !== runId) return;
          setProgress(next);
          setOpen(true);
        },
        onToken: (token: string) => {
          if (runIdRef.current !== runId) return;
          setChars((count) => count + token.length);
        },
      };

      const work: Promise<{ recipe: DistilledRecipe; kind: 'method' | 'recipe' }> =
        options.model === 'smollm-135m'
          ? generateLocalMethod(options.base, options.context, {
              model: options.model,
              ...common,
            }).then(({ recipe }) => ({ recipe, kind: 'method' as const }))
          : generateLocalRecipe(options.context, {
              model: options.model,
              base: options.base,
              ...common,
            }).then(({ recipe }) => ({ recipe, kind: 'recipe' as const }));

      void work
        .then(({ recipe, kind }) => {
          if (runIdRef.current !== runId) return;
          const draft: RecipeRecord = {
            id: newId(),
            recipe,
            generatedAt: new Date().toISOString(),
          };

          if (kind === 'method') {
            setGenerated([
              options.records[0]!,
              draft,
              ...options.records.slice(1),
            ]);
            setNote(`The on-device AI wrote a fresh method for “${recipe.title}”.`);
          } else {
            setGenerated([
              draft,
              ...options.records.filter((item) => item.recipe.title !== recipe.title),
            ]);
            setNote(`The on-device AI wrote “${recipe.title}” from your kitchen.`);
          }

          setProgress(null);
          setRunning(false);
          setOpen(false);
        })
        .catch((caught: unknown) => {
          if ((caught as Error)?.name === 'AbortError' || runIdRef.current !== runId) return;
          setProgress(null);
          setRunning(false);
          setOpen(false);
          setError(
            (caught as Error)?.message ?? 'The local model could not finish. The library menu is ready.',
          );
        })
        .finally(() => {
          if (runIdRef.current === runId) abortRef.current = null;
        });
    },
    [setGenerated],
  );

  const retry = useCallback(() => {
    if (lastRunRef.current) start(lastRunRef.current);
  }, [start]);

  const dismiss = useCallback(() => {
    setOpen(false);
    setError(null);
  }, []);

  const reset = useCallback(() => {
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    setOpen(false);
    setError(null);
    setNote(null);
    setProgress(null);
    setChars(0);
  }, []);

  // Only cancel when the whole app unmounts, not when a screen changes.
  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      cancelLocalAi();
    };
  }, []);

  const value = useMemo<LocalChefValue>(
    () => ({
      supported: isLocalAiSupported(),
      running,
      progress,
      error,
      chars,
      open,
      note,
      start,
      retry,
      dismiss,
      reset,
    }),
    [running, progress, error, chars, open, note, start, retry, dismiss, reset],
  );

  return <LocalChefContext.Provider value={value}>{children}</LocalChefContext.Provider>;
}

export function useLocalChef(): LocalChefValue {
  const value = useContext(LocalChefContext);
  if (!value) throw new Error('useLocalChef must be used inside LocalChefProvider');
  return value;
}
