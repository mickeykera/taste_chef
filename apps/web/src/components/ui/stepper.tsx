import { Minus, Plus } from 'lucide-react';
import { Button } from './button';

export function NumberStepper({
  label,
  value,
  displayValue,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  displayValue?: string;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  const decrease = () => onChange(Math.max(min, value - step));
  const increase = () => onChange(Math.min(max, value + step));

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="field-label mb-0">{label}</span>
        <span className="text-[13px] font-medium tabular-nums text-foreground">
          {displayValue ?? value}
        </span>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-hairline bg-background p-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Decrease ${label}`}
          onClick={decrease}
          disabled={value <= min}
          className="h-9 w-9 rounded-md"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </Button>
        <span className="text-sm font-medium tabular-nums text-foreground">
          {displayValue ?? value}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Increase ${label}`}
          onClick={increase}
          disabled={value >= max}
          className="h-9 w-9 rounded-md"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
