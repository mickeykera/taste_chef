import type { LucideIcon } from 'lucide-react';
import { Button } from './button';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className = '',
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-dashed border-hairline bg-card px-6 py-12 text-center ${className}`}
    >
      <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-surface text-foreground">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="text-[17px] font-medium tracking-[-0.02em] text-foreground">{title}</h3>
      {description ? (
        <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-body">{description}</p>
      ) : null}
      {action || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  compact = false,
}: {
  message: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={
        compact
          ? 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-surface px-4 py-3'
          : 'rounded-lg border border-hairline bg-card px-6 py-10 text-center'
      }
    >
      <div className={compact ? 'min-w-0' : 'mx-auto max-w-md'}>
        <p className="text-sm font-medium text-foreground">Something went wrong</p>
        <p className="mt-1 text-[13px] leading-relaxed text-body">{message}</p>
      </div>
      {onRetry ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className={compact ? '' : 'mt-4'}
        >
          Try again
        </Button>
      ) : null}
    </div>
  );
}
