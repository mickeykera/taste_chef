import { useRef, useState } from 'react';
import type { DietGoal, DietType } from '@tastechef/shared';
import { useAccount } from '../account';
import { useStore, type ThemePreference } from '../state';
import { Button, Chip, Field, Section, Switch } from '../components/ui';
import {
  AlertIcon,
  BowlIcon,
  CheckIcon,
  CloudIcon,
  LeafIcon,
  MoonIcon,
  ProfileIcon,
  SlidersIcon,
  SunIcon,
} from '../icons';

const DIETS: Array<{ id: DietType; label: string }> = [
  { id: 'omnivore', label: 'Omnivore' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'high_protein', label: 'High protein' },
  { id: 'low_carb', label: 'Low carb' },
  { id: 'keto', label: 'Keto' },
  { id: 'gluten_free', label: 'Gluten free' },
  { id: 'dairy_free', label: 'Dairy free' },
  { id: 'paleo', label: 'Paleo' },
  { id: 'halal', label: 'Halal' },
  { id: 'kosher', label: 'Kosher' },
];

const GOALS: Array<{ id: DietGoal; label: string }> = [
  { id: 'eat_healthier', label: 'Eat healthier' },
  { id: 'lose_weight', label: 'Lose weight' },
  { id: 'build_muscle', label: 'Build muscle' },
  { id: 'maintain', label: 'Maintain' },
];

const THEMES: Array<{ id: ThemePreference; label: string; icon: typeof SunIcon }> = [
  { id: 'light', label: 'Light', icon: SunIcon },
  { id: 'dark', label: 'Dark', icon: MoonIcon },
  { id: 'system', label: 'System', icon: SlidersIcon },
];

export function ProfileScreen({ onOpenAuth }: { onOpenAuth: () => void }) {
  const { state, updateProfile, setAppearance, reset } = useStore();
  const {
    configured,
    email,
    status,
    lastSyncedAt,
    syncError,
    signOut,
    syncNow,
    exportPreferences,
    importPreferences,
  } = useAccount();
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { profile } = state;
  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase())
    .slice(0, 2)
    .join('');

  const toggleDiet = (diet: DietType) => {
    if (diet === 'omnivore') {
      updateProfile({ dietTypes: ['omnivore'] });
      return;
    }
    const current = profile.dietTypes.filter((item) => item !== 'omnivore');
    const next = current.includes(diet)
      ? current.filter((item) => item !== diet)
      : [...current, diet];
    updateProfile({ dietTypes: next.length > 0 ? next : ['omnivore'] });
  };

  const syncStatus: string =
    status === 'synced'
      ? lastSyncedAt
        ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`
        : 'Synced'
      : status === 'offline' || status === 'error'
        ? (syncError ?? 'Offline — changes stay on this device until you reconnect')
        : status === 'syncing'
          ? 'Syncing changes…'
          : status === 'connecting'
            ? 'Connecting…'
            : status === 'disabled'
              ? 'Not available in this build'
              : 'Not signed in';

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = await importPreferences(file);
    setImportMessage(
      result.ok
        ? 'Preferences imported and saved on this device.'
        : (result.error ?? 'Could not import that file.'),
    );
  };

  return (
    <div className="screen profile-screen">
      <header className="screen-head">
        <p className="eyebrow">Your account, on this device</p>
        <h1 className="display hero-title">
          The <em>cook.</em>
        </h1>
      </header>

      <div className="card profile-card">
        <div className="avatar">{initials || <ProfileIcon size={26} />}</div>
        <div className="profile-copy">
          <strong>{profile.name || 'Anonymous cook'}</strong>
          <span>
            {profile.dietTypes
              .filter((diet) => diet !== 'omnivore')
              .map((diet) => diet.replace(/_/g, ' '))
              .join(' · ') || 'Omnivore'}
          </span>
        </div>
        <span className="profile-goal">{profile.dietGoal.replace(/_/g, ' ')}</span>
      </div>

      <Section title="Identity">
        <div className="card form-card">
          <Field
            label="Name"
            placeholder="Your name"
            value={profile.name}
            onChange={(event) => updateProfile({ name: event.target.value })}
          />
          <Field
            label="Daily calorie target (optional)"
            placeholder="e.g. 2000"
            inputMode="numeric"
            value={profile.calorieTarget ? String(profile.calorieTarget) : ''}
            onChange={(event) =>
              updateProfile({
                calorieTarget: event.target.value
                  ? Number(event.target.value.replace(/[^0-9]/g, ''))
                  : null,
              })
            }
          />
        </div>
      </Section>

      <Section title="Diet">
        <div className="card form-card">
          <div className="chip-grid">
            {DIETS.map((diet) => (
              <Chip
                key={diet.id}
                active={profile.dietTypes.includes(diet.id)}
                onClick={() => toggleDiet(diet.id)}
              >
                {profile.dietTypes.includes(diet.id) && <CheckIcon size={14} />}
                {diet.label}
              </Chip>
            ))}
          </div>
          <p className="muted-small">
            Diet rules are applied at generation time and the final recipe is re-checked.
          </p>
        </div>
      </Section>

      <Section title="Goal">
        <div className="chip-row">
          {GOALS.map((goal) => (
            <Chip
              key={goal.id}
              active={profile.dietGoal === goal.id}
              onClick={() => updateProfile({ dietGoal: goal.id })}
            >
              {goal.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Appearance">
        <div className="card form-card">
          <div className="theme-options" role="group" aria-label="App appearance">
            {THEMES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`theme-option ${state.appearance === id ? 'is-active' : ''}`}
                aria-pressed={state.appearance === id}
                onClick={() => setAppearance(id)}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <p className="muted-small">
            Light is the default. Choose System to match your phone's light or dark setting.
          </p>
        </div>
      </Section>

      <Section title="Kitchen rules">
        <div className="card form-card">
          <Switch
            checked={profile.assumeStaples}
            onChange={(next) => updateProfile({ assumeStaples: next })}
            label="Assume basic staples"
            description="Salt, pepper, olive oil, water and sugar are treated as always available."
          />
        </div>
      </Section>

      <Section title="At a glance">
        <div className="stat-strip">
          <div className="stat">
            <strong>{state.pantry.length}</strong>
            <span>pantry</span>
          </div>
          <div className="stat">
            <strong>{state.taste.length}</strong>
            <span>taste rules</span>
          </div>
          <div className="stat">
            <strong>{state.saved.length}</strong>
            <span>saved</span>
          </div>
          <div className="stat">
            <strong>{state.tasteModel.signals}</strong>
            <span>learned</span>
          </div>
        </div>
      </Section>

      <div className="card about-card">
        <div className="about-row">
          <span className="about-icon"><BowlIcon size={20} /></span>
          <div>
            <strong>Distilled chef v1</strong>
            <p>
              A curated recipe corpus, ingredient knowledge base and tiny taste model. The
              recipe engine runs entirely on device; if you sign in, only your preference
              snapshot syncs to your account.
            </p>
          </div>
        </div>
        <div className="about-row">
          <span className="about-icon"><LeafIcon size={20} /></span>
          <div>
            <strong>Works in airplane mode</strong>
            <p>Every recipe, substitution and nutrition estimate is computed on device.</p>
          </div>
        </div>
      </div>

      <Section title="Cloud sync">
        <div className="card form-card">
          <div className="cloud-head">
            <span className="cloud-icon">
              <CloudIcon size={20} />
            </span>
            <div className="cloud-copy">
              <strong>{email ?? (configured ? 'Not signed in' : 'Local-only build')}</strong>
              <span
                className={
                  status === 'offline' || status === 'error'
                    ? 'cloud-status is-warning'
                    : 'cloud-status'
                }
              >
                {syncStatus}
              </span>
            </div>
          </div>

          {!configured ? (
            <p className="muted-small">
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> when
              building to enable accounts. Your JSON backup still works offline.
            </p>
          ) : email ? (
            <>
              <p className="muted-small">
                Your preferences are saved to your TasteChef account and this phone. Changes sync
                automatically.
              </p>
              <div className="button-row">
                <Button
                  variant="secondary"
                  onClick={() => void syncNow()}
                  disabled={status === 'syncing' || status === 'connecting'}
                >
                  Sync now
                </Button>
                <Button variant="secondary" onClick={() => void signOut()}>
                  Sign out
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="muted-small">
                Create an account or sign in to keep your kitchen on other phones. Offline use is
                always available.
              </p>
              <Button className="full-width" onClick={onOpenAuth}>
                Sign in or create account
              </Button>
            </>
          )}
        </div>
      </Section>

      <Section title="Your data">
        <div className="card form-card">
          <p className="data-status">
            <span className="data-dot" /> Saved automatically on this device
          </p>
          <p className="muted-small">
            Your name, diet, goal, pantry, taste rules, generated recipes, saved recipes and
            ratings are written to local storage as you go, plus a JSON file in the app's data
            folder on phones. Export or import that JSON to move the file yourself.
          </p>
          <div className="button-row">
            <Button variant="secondary" onClick={() => void exportPreferences()}>
              Export JSON
            </Button>
            <Button variant="secondary" onClick={() => fileInput.current?.click()}>
              Import JSON
            </Button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={handleImport}
          />
          {importMessage && (
            <p className="muted-small" role="status">
              {importMessage}
            </p>
          )}
        </div>
      </Section>

      <Section title="Danger zone">
        <div className="card form-card">
          {confirmReset ? (
            <div className="confirm-reset">
              <p>
                <AlertIcon size={16} /> This erases your pantry, saved recipes and learned taste
                model{email ? ' on this phone and in your account' : ''}.
              </p>
              <div className="button-row">
                <Button variant="secondary" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
                <Button onClick={reset}>Yes, erase everything</Button>
              </div>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setConfirmReset(true)}>
              Reset all data
            </Button>
          )}
        </div>
      </Section>
    </div>
  );
}
