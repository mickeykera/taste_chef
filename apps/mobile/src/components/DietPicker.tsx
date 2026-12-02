import { useState, type FormEvent } from 'react';
import {
  DIET_PRESETS,
  matchDietPreset,
  type DietGuidance,
  type DietGroup,
  type DietType,
} from '@tastechef/shared';
import { customDietKey, researchDiet, upsertCustomDiet } from '../dietResearch';
import { Button, Chip, Field } from './ui';
import { CheckIcon, CloseIcon, SparkIcon } from '../icons';

const GROUPS: Array<{ id: DietGroup; label: string }> = [
  { id: 'everyday', label: 'Everyday patterns' },
  { id: 'plant', label: 'Plant-forward' },
  { id: 'nutrition', label: 'Nutrition goals' },
  { id: 'health', label: 'Health conditions' },
  { id: 'religious', label: 'Religious' },
];

export function DietPicker({
  dietTypes,
  customDiets,
  onChange,
  onCustomDietsChange,
  showGroups = true,
}: {
  dietTypes: DietType[];
  customDiets: DietGuidance[];
  onChange: (next: DietType[]) => void;
  onCustomDietsChange: (next: DietGuidance[]) => void;
  showGroups?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const togglePreset = (diet: DietType) => {
    if (diet === 'omnivore') {
      onChange(['omnivore']);
      return;
    }
    const current = dietTypes.filter((item) => item !== 'omnivore');
    const next = current.includes(diet)
      ? current.filter((item) => item !== diet)
      : [...current, diet];
    onChange(next.length > 0 ? next : ['omnivore']);
  };

  const submitCustom = async (event: FormEvent) => {
    event.preventDefault();
    const name = query.trim();
    if (name.length < 2 || busy) return;

    const preset = matchDietPreset(name);
    if (preset) {
      togglePreset(preset);
      setQuery('');
      setStatus(null);
      return;
    }

    setBusy(true);
    setStatus('Looking up this diet…');
    try {
      const result = await researchDiet(name);
      onCustomDietsChange(upsertCustomDiet(customDiets, result.diet));
      setQuery('');
      if (result.online && result.diet.confidence !== 'low') {
        setStatus(`Added “${result.diet.name}” from ${result.provider} research.`);
      } else if (result.diet.confidence === 'low') {
        setStatus(
          `Added “${result.diet.name}”. I could not verify specific rules, so cooking still works with a whole-food default.`,
        );
      } else {
        setStatus(`Added “${result.diet.name}” using the offline food knowledge base.`);
      }
    } catch {
      setStatus('The lookup did not finish, so nothing was changed. You can try again.');
    } finally {
      setBusy(false);
    }
  };

  const removeCustom = (slug: string) => {
    onCustomDietsChange(customDiets.filter((diet) => customDietKey(diet) !== slug));
  };

  return (
    <div className="diet-picker">
      {GROUPS.filter((group) => !showGroups || DIET_PRESETS.some((p) => p.group === group.id)).map(
        (group) => (
          <div key={group.id} className="diet-group">
            {showGroups && <p className="diet-group-label">{group.label}</p>}
            <div className="chip-grid">
              {DIET_PRESETS.filter((preset) => preset.group === group.id).map((preset) => {
                const active =
                  preset.id === 'omnivore'
                    ? dietTypes.length === 0 || dietTypes.includes('omnivore')
                    : dietTypes.includes(preset.id);
                return (
                  <Chip
                    key={preset.id}
                    active={active}
                    title={preset.description}
                    onClick={() => togglePreset(preset.id)}
                  >
                    {active && <CheckIcon size={14} />}
                    {preset.label}
                  </Chip>
                );
              })}
            </div>
          </div>
        ),
      )}

      {customDiets.length > 0 && (
        <div className="custom-diet-list">
          {customDiets.map((diet) => (
            <div key={customDietKey(diet)} className="custom-diet-card">
              <div className="custom-diet-head">
                <div>
                  <strong>{diet.name}</strong>
                  <span className="custom-diet-meta">
                    {diet.source === 'web'
                      ? `Web research · ${diet.confidence} confidence`
                      : diet.source === 'builtin'
                        ? 'Built-in rules'
                        : `Offline rules · ${diet.confidence} confidence`}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove ${diet.name}`}
                  onClick={() => removeCustom(customDietKey(diet))}
                >
                  <CloseIcon size={16} />
                </button>
              </div>
              {diet.summary && <p className="custom-diet-summary">{diet.summary}</p>}
              {diet.rules.length > 0 && (
                <details className="custom-diet-rules">
                  <summary>How this diet is applied</summary>
                  <ul>
                    {diet.rules.slice(0, 8).map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                  {diet.excludeIngredients.length > 0 && (
                    <p>
                      <strong>Avoids:</strong> {diet.excludeIngredients.slice(0, 12).join(', ')}
                    </p>
                  )}
                  {diet.preferIngredients.length > 0 && (
                    <p>
                      <strong>Favors:</strong> {diet.preferIngredients.slice(0, 12).join(', ')}
                    </p>
                  )}
                  {diet.sources.length > 0 && (
                    <p className="custom-diet-sources">
                      <strong>Sources:</strong>{' '}
                      {diet.sources.map((source, index) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {source.title || `Source ${index + 1}`}
                        </a>
                      ))}
                    </p>
                  )}
                </details>
              )}
            </div>
          ))}
        </div>
      )}

      <form className="custom-diet-form" onSubmit={submitCustom}>
        <Field
          label="Another diet?"
          placeholder="e.g. low histamine, Mediterranean, no pork"
          value={query}
          maxLength={80}
          onChange={(event) => {
            setQuery(event.target.value);
            setStatus(null);
          }}
          enterKeyHint="search"
        />
        <Button type="submit" variant="secondary" disabled={busy || query.trim().length < 2}>
          <SparkIcon size={16} />
          {busy ? 'Researching…' : 'Research diet'}
        </Button>
      </form>
      <p className="field-hint">
        I look up the diet name and turn it into recipe rules. Only the diet name is searched. If
        you are offline, the built-in food knowledge still applies and cooking keeps working.
      </p>
      {status && <p className="diet-status">{status}</p>}
    </div>
  );
}
