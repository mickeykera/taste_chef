import { useCallback, useEffect, useState } from 'react';
import { useStore, type RecipeRecord } from './state';
import { BottomNav, type Screen } from './components/BottomNav';
import { RecipeSheet } from './components/RecipeSheet';
import { Onboarding } from './screens/Onboarding';
import { GenerateScreen } from './screens/Generate';
import { PantryScreen } from './screens/Pantry';
import { TasteScreen } from './screens/Taste';
import { SavedScreen } from './screens/Saved';
import { ProfileScreen } from './screens/Profile';
import { BowlIcon } from './icons';

export function App() {
  const { state, setLastScreen } = useStore();
  const [screen, setScreen] = useState<Screen>(() => state.lastScreen);
  const [selected, setSelected] = useState<RecipeRecord | null>(null);

  const goTo = useCallback(
    (next: Screen) => {
      setScreen(next);
      setLastScreen(next);
    },
    [setLastScreen],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen]);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const preference = state.appearance;
      const resolved = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
      if (preference === 'system') {
        root.removeAttribute('data-theme');
      } else {
        root.dataset.theme = preference;
      }
      root.style.colorScheme = preference === 'system' ? 'light dark' : preference;
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((meta) =>
          meta.setAttribute('content', resolved === 'dark' ? '#141314' : '#ffffff'),
        );
    };

    apply();
    if (state.appearance !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [state.appearance]);

  if (!state.onboarded) {
    return <Onboarding />;
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <span className="brand-mark">
            <BowlIcon size={18} /> TasteChef
          </span>
          <span className="offline-badge">
            <span className="offline-dot" /> Offline chef
          </span>
        </div>
      </header>
      <main className="app-main" key={screen}>
        {screen === 'generate' && (
          <GenerateScreen onOpenRecipe={setSelected} onNavigate={goTo} />
        )}
        {screen === 'pantry' && <PantryScreen />}
        {screen === 'taste' && <TasteScreen />}
        {screen === 'saved' && <SavedScreen onOpenRecipe={setSelected} />}
        {screen === 'profile' && <ProfileScreen />}
      </main>
      <BottomNav screen={screen} onChange={goTo} />
      <RecipeSheet record={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
