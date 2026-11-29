'use client';

import { useEffect, useRef, useState } from 'react';
import { Carrot, Clock3, Plus, Search, X } from 'lucide-react';
import type { PantryItem } from '@tastechef/shared';
import { getAuthSession } from '@/lib/auth';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Chip, StaticChip } from '@/components/ui/chip';
import { Switch } from '@/components/ui/switch';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

const COMMON_SUGGESTIONS = [
  'Eggs',
  'Chicken breast',
  'Garlic',
  'Onion',
  'Rice',
  'Olive oil',
  'Pasta',
  'Canned tomatoes',
  'Bell peppers',
  'Soy sauce',
  'Spinach',
  'Butter',
  'Parmesan',
  'Lemon',
  'Greek yoghurt',
  'Red lentils',
];

export default function PantryPage() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ingredient, setIngredient] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [expiringSoon, setExpiringSoon] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const ingredientRef = useRef<HTMLInputElement>(null);

  const suggestions = COMMON_SUGGESTIONS.filter((suggestion) => {
    const term = ingredient.trim().toLowerCase();
    if (!term) return false;
    return (
      suggestion.toLowerCase().includes(term) &&
      suggestion.toLowerCase() !== term
    );
  }).slice(0, 6);

  const loadPantry = async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const session = await getAuthSession();
      if (!session) return;
      const data = await api.pantry.list(session.token);
      setItems(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not load your pantry.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPantry();
  }, []);

  const pickSuggestion = (value: string) => {
    setIngredient(value);
    setSuggestionsOpen(false);
    setHighlight(-1);
    ingredientRef.current?.focus();
  };

  const handleAddItem = async (event?: React.FormEvent, customName?: string) => {
    if (event) event.preventDefault();
    const nameToAdd = (customName ?? ingredient).trim();
    if (!nameToAdd) return;

    setAdding(true);
    setError(null);

    try {
      const session = await getAuthSession();
      if (!session) throw new Error('Signed out.');

      const newItem = await api.pantry.create(session.token, {
        ingredient: nameToAdd,
        quantity: quantity.trim() || undefined,
        unit: unit.trim() || undefined,
        expiring_soon: expiringSoon,
      });

      setItems((prev) => [newItem, ...prev]);
      setIngredient('');
      setQuantity('');
      setUnit('');
      setExpiringSoon(false);
      setSuggestionsOpen(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to add item.';
      setError(message);
    } finally {
      setAdding(false);
    }
  };

  const handleToggleExpiring = async (item: PantryItem) => {
    try {
      const session = await getAuthSession();
      if (!session) return;

      const updated = await api.pantry.update(session.token, item.id, {
        expiring_soon: !item.expiring_soon,
      });

      setItems((prev) => prev.map((entry) => (entry.id === item.id ? updated : entry)));
    } catch (err) {
      console.error('Failed to toggle expiring', err);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      const session = await getAuthSession();
      if (!session) return;
      await api.pantry.remove(session.token, id);
      setItems((prev) => prev.filter((entry) => entry.id !== id));
    } catch (err) {
      console.error('Failed to remove item', err);
    }
  };

  const expiringItems = items.filter((item) => item.expiring_soon);
  const freshItems = items.filter((item) => !item.expiring_soon);

  const renderItems = (list: PantryItem[]) => (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {list.map((item) => (
        <div
          key={item.id}
          className={cn(
            'flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3.5',
            item.expiring_soon ? 'border-foreground/25' : 'border-hairline',
          )}
        >
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="truncate text-sm font-medium capitalize text-foreground">
                {item.ingredient}
              </span>
              {item.expiring_soon ? <StaticChip tone="inverse">Use first</StaticChip> : null}
            </div>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              {item.quantity || item.unit
                ? `${item.quantity ?? ''} ${item.unit ?? ''}`.trim()
                : 'No quantity set'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => handleToggleExpiring(item)}
              aria-label={
                item.expiring_soon
                  ? `Mark ${item.ingredient} as fresh`
                  : `Mark ${item.ingredient} as expiring soon`
              }
              className={cn(
                'grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-surface',
                item.expiring_soon ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              <Clock3 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleRemove(item.id)}
              aria-label={`Remove ${item.ingredient}`}
              className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        meta="Pantry"
        title="What is in the kitchen?"
        description="Add what you have, flag anything that needs using first, and recipes will start from there."
        actions={
          <StaticChip>
            {items.length} {items.length === 1 ? 'ingredient' : 'ingredients'}
          </StaticChip>
        }
      />

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleAddItem} className="space-y-4">
          <div>
            <label htmlFor="ingredient" className="field-label mb-2 block">
              Add an ingredient
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="ingredient"
                  ref={ingredientRef}
                  type="text"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={suggestionsOpen && suggestions.length > 0}
                  aria-controls="ingredient-suggestions"
                  autoComplete="off"
                  placeholder="Start typing — eggs, lentils, yoghurt…"
                  value={ingredient}
                  onChange={(event) => {
                    setIngredient(event.target.value);
                    setSuggestionsOpen(true);
                    setHighlight(-1);
                  }}
                  onFocus={() => setSuggestionsOpen(true)}
                  onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 120)}
                  onKeyDown={(event) => {
                    if (!suggestions.length) return;
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      setSuggestionsOpen(true);
                      setHighlight((prev) => (prev + 1) % suggestions.length);
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault();
                      setHighlight((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
                    } else if (event.key === 'Enter' && highlight >= 0) {
                      event.preventDefault();
                      const choice = suggestions[highlight];
                      if (choice) pickSuggestion(choice);
                    } else if (event.key === 'Escape') {
                      setSuggestionsOpen(false);
                      setHighlight(-1);
                    }
                  }}
                  className="pl-10"
                />
                {suggestionsOpen && suggestions.length > 0 ? (
                  <ul
                    id="ingredient-suggestions"
                    role="listbox"
                    aria-label="Ingredient suggestions"
                    className="absolute inset-x-0 top-[calc(100%+4px)] z-20 overflow-hidden rounded-lg border border-hairline bg-background p-1"
                  >
                    {suggestions.map((suggestion, index) => (
                      <li key={suggestion} role="option" aria-selected={index === highlight}>
                        <button
                          type="button"
                          tabIndex={-1}
                          onMouseDown={(event) => {
                            event.preventDefault();
                            pickSuggestion(suggestion);
                          }}
                          className={cn(
                            'w-full rounded-md px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-surface',
                            index === highlight && 'bg-surface',
                          )}
                        >
                          {suggestion}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <Button type="submit" disabled={adding || !ingredient.trim()} className="sm:w-auto">
                <Plus className="h-4 w-4" aria-hidden="true" />
                {adding ? 'Adding…' : 'Add'}
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[140px_140px_1fr] sm:items-center">
            <div>
              <label htmlFor="quantity" className="sr-only">
                Quantity
              </label>
              <Input
                id="quantity"
                placeholder="Qty"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="unit" className="sr-only">
                Unit
              </label>
              <Input
                id="unit"
                placeholder="Unit"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3.5 py-2.5">
              <span className="text-[13px] leading-snug text-body">
                Use this first — it is expiring soon
              </span>
              <Switch
                checked={expiringSoon}
                onCheckedChange={setExpiringSoon}
                label="Mark as expiring soon"
              />
            </div>
          </div>

          {error ? <ErrorState message={error} compact /> : null}

          <div className="border-t border-hairline pt-4">
            <span className="field-label mb-2 block">Quick add</span>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_SUGGESTIONS.slice(0, 12).map((suggestion) => (
                <Chip
                  key={suggestion}
                  onClick={() => handleAddItem(undefined, suggestion)}
                  disabled={adding}
                  className="min-h-8 px-3 py-1 text-[12px]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  {suggestion}
                </Chip>
              ))}
            </div>
          </div>
        </form>
      </Card>

      <section aria-labelledby="inventory-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="inventory-heading" className="text-[20px] font-medium tracking-[-0.025em] text-foreground">
              Inventory
            </h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {expiringItems.length > 0
                ? `${expiringItems.length} item${expiringItems.length === 1 ? '' : 's'} flagged to use first.`
                : 'Nothing is flagged as expiring right now.'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-2.5 sm:grid-cols-2" aria-busy="true" aria-label="Loading pantry">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-[74px] w-full" />
            ))}
          </div>
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={loadPantry} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Carrot}
            title="Your pantry is empty"
            description="Add a few staples to get recipes that actually use what you own. You can always refine quantities later."
            action={
              <Button onClick={() => ingredientRef.current?.focus()}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add your first ingredient
              </Button>
            }
          />
        ) : (
          <div className="space-y-6">
            {expiringItems.length > 0 ? (
              <div className="space-y-2.5">
                <h3 className="field-label">Use first</h3>
                {renderItems(expiringItems)}
              </div>
            ) : null}
            {freshItems.length > 0 ? (
              <div className="space-y-2.5">
                <h3 className="field-label">
                  {expiringItems.length > 0 ? 'Everything else' : 'In the pantry'}
                </h3>
                {renderItems(freshItems)}
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
