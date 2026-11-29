import { ChefHat } from 'lucide-react';
import { cn } from '@/lib/cn';

export function Brand({
  inverse = false,
  className,
  markOnly = false,
}: {
  inverse?: boolean;
  className?: string;
  markOnly?: boolean;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <ChefHat className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
      </span>
      {markOnly ? null : (
        <span
          className={cn(
            'text-[19px] font-medium tracking-[-0.035em]',
            inverse ? 'text-inverse-foreground' : 'text-foreground',
          )}
        >
          TasteChef
        </span>
      )}
    </span>
  );
}
