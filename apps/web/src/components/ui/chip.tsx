import { cn } from '@/lib/cn';

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

export function Chip({ selected = false, className, children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors',
        selected
          ? 'border-primary/30 bg-primary/10 text-primary'
          : 'border-hairline bg-background text-body hover:border-muted-foreground/40 hover:text-foreground',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function StaticChip({
  className,
  children,
  tone = 'neutral',
}: {
  className?: string;
  children: React.ReactNode;
  tone?: 'neutral' | 'inverse' | 'accent';
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
        tone === 'inverse' && 'border-inverse bg-inverse text-inverse-foreground',
        tone === 'accent' && 'border-primary/30 bg-primary/10 text-primary',
        tone === 'neutral' && 'border-hairline bg-background text-body',
        className,
      )}
    >
      {children}
    </span>
  );
}
