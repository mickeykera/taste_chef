import { cn } from '@/lib/cn';

export function PageHeader({
  meta,
  title,
  description,
  actions,
  className,
}: {
  meta?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="max-w-2xl min-w-0">
        {meta ? (
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {meta}
          </p>
        ) : null}
        <h1 className="text-[28px] leading-[1.08] tracking-[-0.04em] text-foreground sm:text-[36px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2.5 text-[15px] leading-relaxed text-body">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
