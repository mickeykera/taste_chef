'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Check, ShoppingBasket, Plus } from 'lucide-react';
import { getAuthSession } from '@/lib/auth';
import { api } from '@/lib/api';
import type { GroceryList, GroceryItem } from '@tastechef/shared';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StaticChip } from '@/components/ui/chip';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

function GroceryRow({
  item,
  onToggle,
}: {
  item: GroceryItem;
  onToggle: () => void;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 transition-colors',
        item.checked
          ? 'border-hairline bg-surface text-muted-foreground'
          : 'border-hairline bg-background text-foreground hover:border-muted-foreground/40',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid h-5 w-5 shrink-0 place-items-center rounded-[6px] border transition-colors',
          item.checked
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-hairline bg-background text-transparent',
        )}
      >
        <Check className="h-3 w-3" strokeWidth={2.6} />
      </span>
      <span
        className={cn(
          'flex-1 text-[13.5px] font-medium capitalize',
          item.checked && 'text-muted-foreground line-through decoration-1',
        )}
      >
        {item.quantity ? `${item.quantity} ` : ''}
        {item.unit ? `${item.unit} ` : ''}
        {item.ingredient}
      </span>
      <input
        type="checkbox"
        checked={item.checked}
        onChange={onToggle}
        className="sr-only"
        aria-label={item.ingredient}
      />
    </label>
  );
}

export default function GroceryPage() {
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newIngredient, setNewIngredient] = useState('');
  const [adding, setAdding] = useState(false);

  const loadGroceryLists = async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const session = await getAuthSession();
      if (!session) return;
      const data = await api.grocery.list(session.token);
      setLists(data);
    } catch (err) {
      console.error('Failed to load grocery lists', err);
      setLoadError('Could not load your grocery lists. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGroceryLists();
  }, []);

  const handleToggleItem = (listIdx: number, itemIdx: number) => {
    setLists((prev) => {
      const copy = [...prev];
      const list = copy[listIdx];
      if (!list) return prev;
      const items = [...list.items];
      const target = items[itemIdx];
      if (!target) return prev;
      items[itemIdx] = { ...target, checked: !target.checked };
      copy[listIdx] = { ...list, items };
      return copy;
    });
  };

  const handleAddManualItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngredient.trim()) return;

    setAdding(true);
    try {
      const session = await getAuthSession();
      if (!session) return;

      const newItem: GroceryItem = {
        ingredient: newIngredient.trim(),
        checked: false,
      };

      const created = await api.grocery.create(session.token, {
        name: 'Weekly Essentials',
        items: [newItem],
      });

      setLists((prev) => [created, ...prev]);
      setNewIngredient('');
    } catch (err) {
      console.error('Failed to add manual grocery item', err);
    } finally {
      setAdding(false);
    }
  };

  const totalItems = lists.reduce((sum, list) => sum + list.items.length, 0);
  const boughtItems = lists.reduce(
    (sum, list) => sum + list.items.filter((item) => item.checked).length,
    0,
  );

  return (
    <div className="space-y-8">
      <PageHeader
        meta="Basket"
        title="One list, ready to shop."
        description="Missing ingredients from the recipes you cook land here. Tick them off as you go."
        actions={
          <StaticChip>
            {totalItems === 0 ? 'Empty' : `${boughtItems} of ${totalItems} bought`}
          </StaticChip>
        }
      />

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleAddManualItem} className="space-y-3">
          <label htmlFor="grocery-item" className="field-label mb-0 block">
            Add an extra item
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="grocery-item"
              type="text"
              placeholder="Almond milk, fresh basil…"
              value={newIngredient}
              onChange={(e) => setNewIngredient(e.target.value)}
            />
            <Button type="submit" disabled={adding || !newIngredient.trim()} className="shrink-0">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {adding ? 'Adding…' : 'Add item'}
            </Button>
          </div>
        </form>
      </Card>

      {loading ? (
        <ListSkeleton rows={2} />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={loadGroceryLists} />
      ) : lists.length === 0 ? (
        <EmptyState
          icon={ShoppingBasket}
          title="Your basket is empty"
          description="Generate a recipe with missing ingredients and use Add missing. Everything you still need appears here."
          action={
            <Link
              href="/app/generate"
              className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Generate a recipe
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {lists.map((list, listIdx) => {
            const bought = list.items.filter((item) => item.checked).length;
            return (
              <Card key={list.id} className="min-w-0 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3.5">
                  <h2 className="min-w-0 truncate text-[15px] font-medium tracking-[-0.02em] text-foreground">
                    {list.name}
                  </h2>
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {bought} / {list.items.length}
                    </span>
                    <div
                      className="h-1 w-16 overflow-hidden rounded-full bg-surface"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={list.items.length}
                      aria-valuenow={bought}
                      aria-label={`${list.name} progress`}
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-300"
                        style={{
                          width: `${list.items.length === 0 ? 0 : (bought / list.items.length) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {list.items.map((item, itemIdx) => (
                    <GroceryRow
                      key={`${item.ingredient}-${itemIdx}`}
                      item={item}
                      onToggle={() => handleToggleItem(listIdx, itemIdx)}
                    />
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
