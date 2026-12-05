import { useRef, useState } from 'react';
import type { DietGoal } from '@tastechef/shared';
import { useAccount } from '../account';
import { useStore, type ThemePreference } from '../state';
import { DietPicker } from '../components/DietPicker';
import { isLocalAiSupported } from '../localChef/client';
import { LOCAL_AI_MODELS } from '../localChef/types';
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
  SparkIcon,
  SunIcon,
} from '../icons';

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
  const { state, updateProfile, setAppearance, setLocalAi, reset } = useStore();
  const {
    configured,
    providers,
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
          <DietPicker
            dietTypes={profile.dietTypes}
            customDiets={profile.customDiets}
            onChange={(next) => updateProfile({ dietTypes: next })}
            onCustomDietsChange={(next) => updateProfile({ customDiets: next })}
          />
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

      <Section title="On-device AI">
        <div className="card form-card">
          <p className="muted-small">
            The 1,000+ recipe library always works offline. The built-in model rewrites the method
            for your top recipe, using the ingredients the chef already chose for your pantry, diet
            and mood. Nothing leaves the phone and no account is needed.
          </p>
          <div className="ai-model-list" role="group" aria-label="On-device AI model">
            {LOCAL_AI_MODELS.map((model) => (
              <button
                key={model.id}
                type="button"
                className={`ai-model ${state.localAi === model.id ? 'is-active' : ''}`}
                aria-pressed={state.localAi === model.id}
                onClick={() => setLocalAi(model.id)}
              >
                <span className="ai-model-head">
                  <strong>{model.label}</strong>
                  <span className="ai-model-size">{model.size}</span>
                </span>
                <span className="ai-model-desc">{model.description}</span>
                {state.localAi === model.id && (
                  <span className="ai-model-check">
                    <CheckIcon size={14} />
                  </span>
                )}
              </button>
            ))}
          </div>
          {!isLocalAiSupported() && (
            <p className="ai-warning">
              <AlertIcon size={15} /> This browser cannot run WebAssembly workers, so the local
              model is unavailable. The recipe library still works.
            </p>
          )}
          {state.localAi === 'smollm-360m' && (
            <p className="muted-small">
              The 360M AI chef downloads once on first use (about 390 MB) and is then kept on this
              device. It writes a full extra recipe, but can take several minutes on a phone — keep
              the app open and use Wi-Fi for the first run. The library menu is ready immediately.
            </p>
          )}
          <p className="muted-small">
            <SparkIcon size={14} /> SmolLM2 by Hugging Face, Apache-2.0. The built-in model ships
            with the app; the larger model is optional.
          </p>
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
            <strong>Offline + online chef</strong>
            <p>
              A curated recipe corpus, ingredient knowledge base and tiny taste model. The
              recipe engine always runs on device; signing in switches the homescreen to
              Online chef and mirrors only your preference snapshot to Supabase and Firebase.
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

          <p className="cloud-providers">
            {providers.supabase && <span className="is-ready">Supabase</span>}
            {providers.firebase && <span className="is-ready">Firebase</span>}
            {!configured && <span>Local only</span>}
          </p>

          {!configured ? (
            <p className="muted-small">
              Set <code>VITE_SUPABASE_*</code> and/or <code>VITE_FIREBASE_*</code> when building
              to enable accounts and cloud sync. Your JSON backup still works offline.
            </p>
          ) : email ? (
            <>
              <p className="muted-small">
                Your preferences are saved to {providers.label} and this phone. Changes sync
                automatically to every configured database.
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
