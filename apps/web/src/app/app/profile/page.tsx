'use client';

import { useState, useEffect } from 'react';
import { Check, Gauge, Save, Sparkles, Target, UserRound, X } from 'lucide-react';
import { getAuthSession } from '@/lib/auth';
import { api } from '@/lib/api';
import {
  DIET_PRESETS,
  DietGuidanceSchema,
  matchDietPreset,
  type DietGuidance,
  type Profile,
  type DietType,
  type DietGoal,
  type ActivityLevel,
} from '@tastechef/shared';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Chip } from '@/components/ui/chip';
import { SwitchField } from '@/components/ui/switch';
import { ErrorState } from '@/components/ui/states';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

const API_BASE = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001';

const DIET_GROUPS = [
  { id: 'everyday', label: 'Everyday patterns' },
  { id: 'plant', label: 'Plant-forward' },
  { id: 'nutrition', label: 'Nutrition goals' },
  { id: 'health', label: 'Health conditions' },
  { id: 'religious', label: 'Religious' },
] as const;

const DIET_GOALS: { value: DietGoal; label: string; desc: string }[] = [
  { value: 'lose_weight', label: 'Lose weight', desc: 'Calorie deficit with higher protein satiety' },
  { value: 'maintain', label: 'Maintain', desc: 'Balanced macros and steady daily energy' },
  { value: 'build_muscle', label: 'Build muscle', desc: 'Calorie surplus and a high protein target' },
  { value: 'eat_healthier', label: 'Eat healthier', desc: 'Whole foods and micronutrient variety' },
];

const ACTIVITY_LEVELS: Array<{ value: ActivityLevel; label: string }> = [
  { value: 'sedentary', label: 'Sedentary' },
  { value: 'light', label: 'Light' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'active', label: 'Active' },
  { value: 'very_active', label: 'Very active' },
];

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Profile Form state
  const [displayName, setDisplayName] = useState('');
  const [dietTypes, setDietTypes] = useState<DietType[]>([]);
  const [customDiets, setCustomDiets] = useState<DietGuidance[]>([]);
  const [customQuery, setCustomQuery] = useState('');
  const [customBusy, setCustomBusy] = useState(false);
  const [customStatus, setCustomStatus] = useState<string | null>(null);
  const [dietGoal, setDietGoal] = useState<DietGoal>('maintain');
  const [age, setAge] = useState<number | ''>('');
  const [heightCm, setHeightCm] = useState<number | ''>('');
  const [weightKg, setWeightKg] = useState<number | ''>('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [assumeStaples, setAssumeStaples] = useState(true);

  // Calculated / Custom Target
  const [calorieTarget, setCalorieTarget] = useState<number | ''>('');
  const [proteinTarget, setProteinTarget] = useState<number | ''>('');
  const [carbsTarget, setCarbsTarget] = useState<number | ''>('');
  const [fatTarget, setFatTarget] = useState<number | ''>('');

  useEffect(() => {
    async function load() {
      setLoadError(null);
      try {
        const session = await getAuthSession();
        if (!session) return;
        const p = await api.profile.get(session.token);
        setProfile(p);
        setDisplayName(p.display_name ?? '');
        setDietTypes((p.diet_types as DietType[]) ?? []);
        setCustomDiets((p.custom_diets as DietGuidance[]) ?? []);
        setDietGoal(p.diet_goal ?? 'maintain');
        setAge(p.age ?? '');
        setHeightCm(p.height_cm ?? '');
        setWeightKg(p.weight_kg ?? '');
        setActivityLevel(p.activity_level ?? 'moderate');
        setAssumeStaples(p.assume_staples ?? true);
        setCalorieTarget(p.calorie_target ?? '');
        if (p.macro_targets) {
          setProteinTarget(p.macro_targets.protein_g ?? '');
          setCarbsTarget(p.macro_targets.carbs_g ?? '');
          setFatTarget(p.macro_targets.fat_g ?? '');
        }
      } catch (err) {
        console.error('Failed to load profile', err);
        setLoadError('Could not load your profile. Check your connection and try again.');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  // Mifflin-St Jeor Formula calculation
  const calculateMacros = () => {
    const w = Number(weightKg) || 70;
    const h = Number(heightCm) || 170;
    const a = Number(age) || 30;

    // BMR estimate
    const bmr = 10 * w + 6.25 * h - 5 * a + 5;
    const activityMultipliers: Record<ActivityLevel, number> = {
      sedentary: 1.2,
      light: 1.375,
      moderate: 1.55,
      active: 1.725,
      very_active: 1.9,
    };
    let tdee = Math.round(bmr * (activityMultipliers[activityLevel] || 1.55));

    if (dietGoal === 'lose_weight') tdee -= 400;
    if (dietGoal === 'build_muscle') tdee += 300;

    const proteinG = Math.round(w * (dietGoal === 'build_muscle' ? 2.0 : 1.6));
    const fatG = Math.round((tdee * 0.25) / 9);
    const carbsG = Math.round((tdee - proteinG * 4 - fatG * 9) / 4);

    setCalorieTarget(tdee);
    setProteinTarget(proteinG);
    setCarbsTarget(carbsG);
    setFatTarget(fatG);
  };

  const handleToggleDietType = (type: DietType) => {
    setDietTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  };

  const researchCustomDiet = async () => {
    const name = customQuery.trim();
    if (name.length < 2 || customBusy) return;

    const preset = matchDietPreset(name);
    if (preset) {
      setDietTypes((prev) => (prev.includes(preset) ? prev : [...prev, preset]));
      setCustomQuery('');
      setCustomStatus(`“${name}” is a built-in diet, so I selected it above.`);
      return;
    }

    setCustomBusy(true);
    setCustomStatus('Looking up this diet…');
    try {
      const response = await fetch(`${API_BASE}/api/v1/diets/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error('lookup failed');
      const body = (await response.json()) as { data?: unknown; meta?: { provider?: string } };
      const parsed = DietGuidanceSchema.safeParse(body.data);
      if (!parsed.success) throw new Error('invalid guidance');
      setCustomDiets((prev) => {
        const next = prev.filter((diet) => diet.slug !== parsed.data.slug);
        return [...next, parsed.data].slice(-12);
      });
      setCustomQuery('');
      setCustomStatus(
        parsed.data.confidence === 'low'
          ? `Added “${parsed.data.name}”. No specific rules could be verified, so it stays a soft preference.`
          : `Added “${parsed.data.name}” from ${body.meta?.provider ?? 'web'} research.`,
      );
    } catch {
      setCustomStatus('The diet lookup failed. Check the API connection and try again.');
    } finally {
      setCustomBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    setSaveError(null);

    try {
      const session = await getAuthSession();
      if (!session) return;

      await api.profile.update(session.token, {
        display_name: displayName.trim() || undefined,
        diet_types: dietTypes,
        custom_diets: customDiets,
        diet_goal: dietGoal,
        age: age ? Number(age) : null,
        height_cm: heightCm ? Number(heightCm) : null,
        weight_kg: weightKg ? Number(weightKg) : null,
        activity_level: activityLevel,
        assume_staples: assumeStaples,
        calorie_target: calorieTarget ? Number(calorieTarget) : null,
        macro_targets: {
          calories: calorieTarget ? Number(calorieTarget) : undefined,
          protein_g: proteinTarget ? Number(proteinTarget) : undefined,
          carbs_g: carbsTarget ? Number(carbsTarget) : undefined,
          fat_g: fatTarget ? Number(fatTarget) : undefined,
        },
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to update profile', err);
      setSaveError('Could not save your profile. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label="Loading profile">
        <div className="space-y-3">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </div>
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-8">
        <PageHeader meta="Settings" title="Profile & goals" />
        <ErrorState message={loadError} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        meta="Settings"
        title="Profile & goals"
        description="Diet style, body stats and nutrition targets. These are used every time TasteChef writes a recipe."
        actions={
          profile ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-hairline px-3 py-1.5 text-[11.5px] font-medium text-muted-foreground">
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
              {profile.onboarding_complete ? 'Profile complete' : 'Finishing setup'}
            </span>
          ) : null
        }
      />

      <form onSubmit={handleSave} className="space-y-4">
        <Card className="p-5 sm:p-6">
          <CardHeader
            title="Identity"
            description="The name used across the app. Nothing here is shared publicly."
          />
          <div className="mt-5 max-w-sm">
            <Label htmlFor="display-name">Display name</Label>
            <Input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader
            title="Diet types"
            description="Pick every style that applies. Recipes respect all selected rules."
          />
          <div className="mt-4 space-y-4">
            {DIET_GROUPS.map((group) => {
              const presets = DIET_PRESETS.filter((preset) => preset.group === group.id);
              if (presets.length === 0) return null;
              return (
                <div key={group.id} className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {group.label}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((preset) => (
                      <Chip
                        key={preset.id}
                        selected={
                          preset.id === 'omnivore'
                            ? dietTypes.length === 0 || dietTypes.includes('omnivore')
                            : dietTypes.includes(preset.id)
                        }
                        onClick={() => handleToggleDietType(preset.id)}
                      >
                        {preset.label}
                      </Chip>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader
            title="Another diet"
            description="Type any diet. TasteChef researches it and turns it into recipe rules."
          />
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input
              type="text"
              value={customQuery}
              onChange={(event) => {
                setCustomQuery(event.target.value);
                setCustomStatus(null);
              }}
              placeholder="e.g. low histamine, no pork, Mediterranean"
              maxLength={80}
              aria-label="Custom diet name"
            />
            <Button
              type="button"
              onClick={() => void researchCustomDiet()}
              disabled={customBusy || customQuery.trim().length < 2}
              className="shrink-0"
            >
              <Sparkles className="h-4 w-4" />
              {customBusy ? 'Researching…' : 'Research'}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted">
            Only the diet name is searched. Offline, the built-in food knowledge still applies.
          </p>
          {customStatus && <p className="mt-2 text-xs text-muted">{customStatus}</p>}
          {customDiets.length > 0 && (
            <ul className="mt-4 space-y-2">
              {customDiets.map((diet) => (
                <li
                  key={diet.slug}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border/70 bg-muted/30 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{diet.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {diet.source === 'web'
                        ? `Web research · ${diet.confidence} confidence`
                        : `Offline rules · ${diet.confidence} confidence`}
                    </p>
                    {diet.summary && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted">{diet.summary}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="rounded-md p-1 text-muted transition hover:bg-muted hover:text-foreground"
                    aria-label={`Remove ${diet.name}`}
                    onClick={() =>
                      setCustomDiets((prev) => prev.filter((item) => item.slug !== diet.slug))
                    }
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader
            title="Primary goal"
            description="One goal at a time keeps recommendations focused."
          />
          <div
            role="radiogroup"
            aria-label="Primary diet goal"
            className="mt-4 grid gap-2.5 sm:grid-cols-2"
          >
            {DIET_GOALS.map((goal) => {
              const active = dietGoal === goal.value;
              return (
                <button
                  key={goal.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setDietGoal(goal.value)}
                  className={cn(
                    'flex items-start gap-3 rounded-lg border px-4 py-3.5 text-left transition-colors',
                    active
                      ? 'border-primary bg-primary/[0.06]'
                      : 'border-hairline bg-background hover:border-muted-foreground/40',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                      active ? 'border-primary bg-primary text-primary-foreground' : 'border-hairline',
                    )}
                  >
                    {active ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{goal.label}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-relaxed text-muted-foreground">
                      {goal.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader
            title="Body stats"
            description="Used only to estimate energy needs. Optional — you can set targets by hand."
            action={
              <Button variant="secondary" size="sm" type="button" onClick={calculateMacros}>
                <Target className="h-3.5 w-3.5" aria-hidden="true" />
                Auto-calculate
              </Button>
            }
          />
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="age">Age</Label>
              <Input
                id="age"
                type="number"
                inputMode="numeric"
                placeholder="Years"
                value={age}
                onChange={(e) => setAge(e.target.value ? Number(e.target.value) : '')}
              />
            </div>
            <div>
              <Label htmlFor="height">Height</Label>
              <Input
                id="height"
                type="number"
                inputMode="numeric"
                placeholder="cm"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value ? Number(e.target.value) : '')}
              />
            </div>
            <div>
              <Label htmlFor="weight">Weight</Label>
              <Input
                id="weight"
                type="number"
                inputMode="numeric"
                placeholder="kg"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value ? Number(e.target.value) : '')}
              />
            </div>
            <div>
              <Label htmlFor="activity">Activity</Label>
              <Select
                id="activity"
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              >
                {ACTIVITY_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {level.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader
            title="Daily targets"
            description="Editable at any time. Auto-calculate fills all four from your stats and goal."
          />
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="calories">Calories</Label>
              <Input
                id="calories"
                type="number"
                inputMode="numeric"
                value={calorieTarget}
                onChange={(e) => setCalorieTarget(e.target.value ? Number(e.target.value) : '')}
                placeholder="2000"
              />
            </div>
            <div>
              <Label htmlFor="protein">Protein (g)</Label>
              <Input
                id="protein"
                type="number"
                inputMode="numeric"
                value={proteinTarget}
                onChange={(e) => setProteinTarget(e.target.value ? Number(e.target.value) : '')}
                placeholder="140"
              />
            </div>
            <div>
              <Label htmlFor="carbs">Carbs (g)</Label>
              <Input
                id="carbs"
                type="number"
                inputMode="numeric"
                value={carbsTarget}
                onChange={(e) => setCarbsTarget(e.target.value ? Number(e.target.value) : '')}
                placeholder="220"
              />
            </div>
            <div>
              <Label htmlFor="fat">Fat (g)</Label>
              <Input
                id="fat"
                type="number"
                inputMode="numeric"
                value={fatTarget}
                onChange={(e) => setFatTarget(e.target.value ? Number(e.target.value) : '')}
                placeholder="60"
              />
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-foreground">
              <UserRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <SwitchField
                label="Assume common staples"
                description="Treat salt, black pepper, olive oil and water as always available, so they are never listed as missing."
                checked={assumeStaples}
                onCheckedChange={setAssumeStaples}
              />
            </div>
          </div>
        </Card>

        {saveError ? <ErrorState message={saveError} compact /> : null}

        {savedSuccess ? (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-lg border border-hairline bg-surface px-4 py-3 text-[13px] font-medium text-foreground"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Profile and nutrition targets saved.
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          <p className="text-[12px] text-muted-foreground">
            Targets are a guide, not medical advice.
          </p>
        </div>
      </form>
    </div>
  );
}
