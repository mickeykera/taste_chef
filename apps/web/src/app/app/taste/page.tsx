'use client';

import { useEffect, useState } from 'react';
import {
  Heart,
  Leaf,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  X,
} from 'lucide-react';
import type { DislikeReason, PreferenceType, TastePreference } from '@tastechef/shared';
import { getAuthSession } from '@/lib/auth';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Chip, StaticChip } from '@/components/ui/chip';
import { SegmentedControl } from '@/components/ui/segmented';
import { SwitchField } from '@/components/ui/switch';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

const PREFERENCE_TYPES: Array<{ value: PreferenceType; label: string; icon: React.ReactNode }> = [
  { value: 'dislike', label: 'Dislike', icon: <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" /> },
  { value: 'like', label: 'Like', icon: <Heart className="h-3.5 w-3.5" aria-hidden="true" /> },
  { value: 'allergy', label: 'Allergy', icon: <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> },
  { value: 'diet_restriction', label: 'Diet rule', icon: <Leaf className="h-3.5 w-3.5" aria-hidden="true" /> },
];

const REASONS: Array<{ value: DislikeReason; label: string }> = [
  { value: 'texture', label: 'Texture' },
  { value: 'flavor', label: 'Flavour' },
  { value: 'smell', label: 'Smell' },
  { value: 'appearance', label: 'Appearance' },
  { value: 'other', label: 'Something else' },
];

const PRIMARY_TEXTURES = ['slimy', 'chewy', 'grainy', 'mushy'];
const EXTRA_TEXTURES = [
  'crunchy',
  'rubbery',
  'gritty',
  'watery',
  'dense',
  'fluffy',
  'creamy',
  'crispy',
];
const ALL_TEXTURES = [...PRIMARY_TEXTURES, ...EXTRA_TEXTURES];

const PRIMARY_WHEN = [
  { value: 'blended', label: 'Blended' },
  { value: 'crispy', label: 'Crispy' },
  { value: 'finely_chopped', label: 'Finely chopped' },
  { value: 'hidden_in_sauce', label: 'Hidden in sauce' },
];
const EXTRA_WHEN = [
  { value: 'cooked_only', label: 'Cooked only' },
  { value: 'raw_only', label: 'Raw only' },
  { value: 'pureed', label: 'Pureed' },
  { value: 'roasted', label: 'Roasted' },
  { value: 'caramelized', label: 'Caramelised' },
];

const TYPE_LABELS: Record<PreferenceType, string> = {
  dislike: 'dislike',
  like: 'like',
  allergy: 'allergy',
  diet_restriction: 'diet rule',
};

function humanize(value: string) {
  return value.replace(/_/g, ' ');
}

export default function TasteProfilePage() {
  const [preferences, setPreferences] = useState<TastePreference[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [ingredient, setIngredient] = useState('');
  const [prefType, setPrefType] = useState<PreferenceType>('dislike');
  const [reason, setReason] = useState<DislikeReason>('texture');
  const [selectedTextures, setSelectedTextures] = useState<string[]>(['slimy']);
  const [acceptableWhen, setAcceptableWhen] = useState<string[]>(['crispy']);
  const [isHardConstraint, setIsHardConstraint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllTextures, setShowAllTextures] = useState(false);
  const [showAllWhen, setShowAllWhen] = useState(false);

  const loadPreferences = async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const session = await getAuthSession();
      if (!session) return;
      const data = await api.taste.list(session.token);
      setPreferences(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not load your taste profile.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPreferences();
  }, []);

  const toggleValue = (value: string, list: string[], setList: (next: string[]) => void) => {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const handleAddPreference = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ingredient.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const session = await getAuthSession();
      if (!session) throw new Error('Signed out.');

      const hard = prefType === 'allergy' ? true : isHardConstraint;

      const created = await api.taste.create(session.token, {
        ingredient: ingredient.trim().toLowerCase(),
        preference_type: prefType,
        reason: prefType === 'dislike' ? reason : undefined,
        texture_words: prefType === 'dislike' ? selectedTextures : [],
        acceptable_when: prefType === 'dislike' ? acceptableWhen : [],
        is_hard_constraint: hard,
        confidence: 1.0,
        source: 'manual',
      });

      setPreferences((prev) => [created, ...prev]);
      setIngredient('');
      setSelectedTextures([]);
      setAcceptableWhen([]);
      setIsHardConstraint(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save preference.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      const session = await getAuthSession();
      if (!session) return;
      await api.taste.remove(session.token, id);
      setPreferences((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error('Failed to remove taste preference', err);
    }
  };

  const allergies = preferences.filter(
    (item) => item.is_hard_constraint || item.preference_type === 'allergy',
  );
  const dislikes = preferences.filter(
    (item) => !item.is_hard_constraint && item.preference_type === 'dislike',
  );
  const dietRules = preferences.filter(
    (item) => !item.is_hard_constraint && item.preference_type === 'diet_restriction',
  );
  const likes = preferences.filter((item) => item.preference_type === 'like');

  const saveLabel =
    prefType === 'allergy'
      ? 'Save allergy'
      : prefType === 'like'
        ? 'Save liked food'
        : prefType === 'diet_restriction'
          ? 'Save diet rule'
          : 'Save dislike';

  const summary = [
    ingredient.trim() || 'This ingredient',
    TYPE_LABELS[prefType],
    prefType === 'dislike' && selectedTextures.length > 0
      ? `avoids ${selectedTextures.join(', ')}`
      : null,
    prefType === 'dislike' && acceptableWhen.length > 0
      ? `okay when ${acceptableWhen.map(humanize).join(', ')}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-8">
      <PageHeader
        meta="Taste profile"
        title="Build rules, not a diet."
        description="Start with one ingredient. Say what bothers you, and when it is acceptable — TasteChef turns that into a rule it can cook around."
      />

      <form onSubmit={handleAddPreference}>
        <Card className="p-5 sm:p-6">
          <div className="space-y-6">
            <div>
              <span className="field-label mb-2 block">1 · What is this about?</span>
              <SegmentedControl
                label="Preference type"
                options={PREFERENCE_TYPES}
                value={prefType}
                onChange={(value) => {
                  setPrefType(value);
                  if (value === 'allergy') setIsHardConstraint(true);
                }}
                className="grid-cols-2 sm:grid-cols-4"
              />
            </div>

            <div>
              <label htmlFor="taste-ingredient" className="field-label mb-2 block">
                2 · Ingredient
              </label>
              <Input
                id="taste-ingredient"
                type="text"
                required
                placeholder="Mushrooms, eggplant, coriander, peanuts…"
                value={ingredient}
                onChange={(event) => setIngredient(event.target.value)}
              />
            </div>

            {prefType === 'dislike' ? (
              <div className="space-y-5 rounded-lg bg-surface p-4 sm:p-5">
                <div>
                  <span className="field-label mb-2 block">3 · Why does it bother you?</span>
                  <div className="flex flex-wrap gap-1.5">
                    {REASONS.map((option) => (
                      <Chip
                        key={option.value}
                        selected={reason === option.value}
                        onClick={() => setReason(option.value)}
                      >
                        {option.label}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="field-label mb-2 block">4 · Which texture is the problem?</span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_TEXTURES.filter(
                      (texture) => showAllTextures || PRIMARY_TEXTURES.includes(texture),
                    ).map((texture) => (
                      <Chip
                        key={texture}
                        selected={selectedTextures.includes(texture)}
                        onClick={() =>
                          toggleValue(texture, selectedTextures, setSelectedTextures)
                        }
                      >
                        {texture}
                      </Chip>
                    ))}
                    {!showAllTextures ? (
                      <Chip onClick={() => setShowAllTextures(true)}>More textures</Chip>
                    ) : null}
                  </div>
                </div>

                <div>
                  <span className="field-label mb-2 block">5 · When is it okay?</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      ...PRIMARY_WHEN,
                      ...(showAllWhen ? EXTRA_WHEN : []),
                    ].map((option) => (
                      <Chip
                        key={option.value}
                        selected={acceptableWhen.includes(option.value)}
                        onClick={() =>
                          toggleValue(option.value, acceptableWhen, setAcceptableWhen)
                        }
                      >
                        {option.label}
                      </Chip>
                    ))}
                    {!showAllWhen ? (
                      <Chip onClick={() => setShowAllWhen(true)}>More ways</Chip>
                    ) : null}
                  </div>
                </div>

                <SwitchField
                  label="Never include it"
                  description="Turn this into a hard rule. Recipes will exclude it under every preparation."
                  checked={isHardConstraint}
                  onCheckedChange={setIsHardConstraint}
                />
              </div>
            ) : null}

            {prefType === 'allergy' ? (
              <div className="flex items-start gap-2.5 rounded-lg bg-surface px-4 py-3.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
                <p className="text-[13px] leading-relaxed text-body">
                  Allergies are always enforced as a hard rule and checked by deterministic code.
                  Always verify packaging, as no app can guarantee an allergen-free kitchen.
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-hairline px-4 py-3">
              <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="text-[12.5px] leading-relaxed text-body">{summary}</span>
            </div>

            {error ? <ErrorState message={error} compact /> : null}

            <Button type="submit" disabled={submitting || !ingredient.trim()}>
              {submitting ? 'Saving…' : saveLabel}
            </Button>
          </div>
        </Card>
      </form>

      <section aria-labelledby="rules-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="rules-heading" className="text-[20px] font-medium tracking-[-0.025em] text-foreground">
              Your rules
            </h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {preferences.length} saved {preferences.length === 1 ? 'rule' : 'rules'} shaping your recipes.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading taste rules">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={loadPreferences} />
        ) : preferences.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="No rules yet"
            description="Add your first dislike, allergy or liked ingredient above. The more specific you are, the better the recipes fit."
          />
        ) : (
          <div className="space-y-6">
            {allergies.length > 0 ? (
              <div className="space-y-2.5">
                <h3 className="field-label">Hard rules</h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {allergies.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-foreground/20 bg-card px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <ShieldAlert className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
                          <span className="truncate text-sm font-medium capitalize text-foreground">
                            {item.ingredient}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] text-muted-foreground">
                          {item.preference_type === 'allergy' ? 'Allergy' : 'Always excluded'} · never included
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        aria-label={`Remove ${item.ingredient} rule`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-surface hover:text-foreground"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {dislikes.length > 0 ? (
              <div className="space-y-2.5">
                <h3 className="field-label">Texture rules</h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {dislikes.map((item) => (
                    <div key={item.id} className="rounded-lg border border-hairline bg-card px-4 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="truncate text-sm font-medium capitalize text-foreground">
                            {item.ingredient}
                          </span>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {item.reason ? <StaticChip>Reason: {humanize(item.reason)}</StaticChip> : null}
                            {item.texture_words?.map((word) => (
                              <StaticChip key={word}>{word}</StaticChip>
                            ))}
                          </div>
                          {item.acceptable_when?.length ? (
                            <p className="mt-2.5 text-[12px] leading-relaxed text-muted-foreground">
                              Okay when {item.acceptable_when.map(humanize).join(', ')}.
                            </p>
                          ) : null}
                          {item.source === 'feedback' ? (
                            <p className="mt-1.5 text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                              Learned from your ratings
                            </p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemove(item.id)}
                          aria-label={`Remove ${item.ingredient} rule`}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-surface hover:text-foreground"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {dietRules.length > 0 ? (
              <div className="space-y-2.5">
                <h3 className="field-label">Diet rules</h3>
                <div className="flex flex-wrap gap-2">
                  {dietRules.map((item) => (
                    <span
                      key={item.id}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-full border border-hairline bg-card py-1.5 pl-3.5 pr-2 text-[13px] text-foreground',
                      )}
                    >
                      <Leaf className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span className="capitalize">{item.ingredient}</span>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        aria-label={`Remove ${item.ingredient} diet rule`}
                        className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-surface hover:text-foreground"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {likes.length > 0 ? (
              <div className="space-y-2.5">
                <h3 className="field-label">Liked ingredients</h3>
                <div className="flex flex-wrap gap-2">
                  {likes.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-2 rounded-full border border-hairline bg-card py-1.5 pl-3.5 pr-2 text-[13px] text-foreground"
                    >
                      <Heart className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span className="capitalize">{item.ingredient}</span>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        aria-label={`Remove ${item.ingredient} from likes`}
                        className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-surface hover:text-foreground"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
