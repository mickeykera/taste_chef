import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const LOCAL_JSON_FILE = 'tastechef-preferences.json';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

/** Keeps a readable JSON copy in the app's private data directory. */
export async function writeLocalJson(state: unknown): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Filesystem.writeFile({
      path: LOCAL_JSON_FILE,
      data: JSON.stringify(state, null, 2),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } catch {
    // The localStorage copy remains authoritative if the file write fails.
  }
}

export async function readLocalJson(): Promise<unknown | null> {
  if (!isNativeApp()) return null;
  try {
    const { data } = await Filesystem.readFile({
      path: LOCAL_JSON_FILE,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    if (typeof data !== 'string') return null;
    return JSON.parse(data) as unknown;
  } catch {
    return null;
  }
}

function downloadOnWeb(state: unknown): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = LOCAL_JSON_FILE;
  anchor.rel = 'noopener';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Shares a JSON file on phones and downloads it in the browser. */
export async function exportJson(state: unknown): Promise<void> {
  if (!isNativeApp()) {
    downloadOnWeb(state);
    return;
  }

  const result = await Filesystem.writeFile({
    path: LOCAL_JSON_FILE,
    data: JSON.stringify(state, null, 2),
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
    recursive: true,
  });

  try {
    await Share.share({
      title: 'TasteChef preferences',
      text: 'Your TasteChef preferences as JSON.',
      url: result.uri,
      dialogTitle: 'Save or share your TasteChef backup',
    });
  } catch {
    // The user dismissed the share sheet; the file is still in the cache.
  }
}
