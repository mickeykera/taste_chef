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
import type { RecipeContext } from '@tastechef/distilled-ai';
import { useStore, type RecipeRecord } from '../state';
import { cancelLocalAi, isLocalAiSupported } from './client';
import { rankLibraryRecipes } from './index';
import type { LocalAiModelId, LocalAiProgress } from './types';

interface LocalChefRunOptions {
  model: Exclude<LocalAiModelId, 'off'>;
  context: RecipeContext;
  /** The library shortlist the AI should rank. */
  records: RecipeRecord[];
}

interface LocalChefValue {
  supported: boolean;
  running: boolean;
  progress: LocalAiProgress | null;
  error: string | null;
  open: boolean;
  note: string | null;
  start: (options: LocalChefRunOptions) => void;
  retry: () => void;
  dismiss: () => void;
  /** Clears a finished/failed run's message without touching an active run. */
  reset: () => void;
}

const LocalChefContext = createContext<LocalChefValue | null>(null);

function focusLabel(context: RecipeContext): string {
  if (context.mood?.trim()) return 'mood';
  if ((context.profile.dietTypes ?? []).some((diet) => diet !== 'omnivore')) return 'diet';
  if ((context.profile.customDiets ?? []).length > 0) return 'diet';
  return 'taste';
}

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
      setOpen(false);
      setNote(null);

      if (!isLocalAiSupported() || options.records.length === 0) {
        setRunning(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      void rankLibraryRecipes(
        options.records.map((record) => record.recipe),
        options.context,
        {
          model: options.model,
          signal: controller.signal,
          onProgress: (next: LocalAiProgress) => {
            if (runIdRef.current !== runId) return;
            setProgress(next);
            setOpen(true);
          },
        },
      )
        .then((result) => {
          if (runIdRef.current !== runId) return;

          const ordered = result.order
            .map((index) => options.records[index])
            .filter((record): record is RecipeRecord => Boolean(record));

          if (ordered.length === 0) {
            throw new Error('The on-device AI could not rank these recipes.');
          }

          const ranked = ordered.map((record, index) => ({
            ...record,
            recipe: {
              ...record.recipe,
              ai_pick: index === 0,
            },
          }));
          setGenerated(ranked);
          setNote(
            `The on-device AI put “${ranked[0]!.recipe.title}” first for your pantry and ${focusLabel(
              options.context,
            )}.`,
          );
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
            (caught as Error)?.message ??
              'The on-device AI could not finish. The library menu is ready.',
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
      open,
      note,
      start,
      retry,
      dismiss,
      reset,
    }),
    [running, progress, error, open, note, start, retry, dismiss, reset],
  );

  return <LocalChefContext.Provider value={value}>{children}</LocalChefContext.Provider>;
}

export function useLocalChef(): LocalChefValue {
  const value = useContext(LocalChefContext);
  if (!value) throw new Error('useLocalChef must be used inside LocalChefProvider');
  return value;
}
