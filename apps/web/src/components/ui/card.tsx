import { cn } from '@/lib/cn';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-lg border border-hairline bg-card', className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-[17px] font-medium leading-snug tracking-[-0.02em] text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-[13.5px] leading-relaxed text-body">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
