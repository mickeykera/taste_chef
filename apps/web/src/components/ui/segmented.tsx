import { cn } from '@/lib/cn';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  count?: number;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('grid gap-1 rounded-lg border border-hairline bg-surface p-1', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex min-h-10 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-body hover:bg-background hover:text-foreground',
            )}
          >
            {option.icon}
            <span className="truncate">{option.label}</span>
            {typeof option.count === 'number' ? (
              <span
                className={cn(
                  'ml-0.5 text-[10px] font-semibold tabular-nums',
                  active ? 'text-primary-foreground' : 'text-muted-foreground',
                )}
              >
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
