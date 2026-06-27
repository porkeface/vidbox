import { cn } from '../../lib/utils';

interface SpinnerProps {
  className?: string;
  size?: number;
}

export function Spinner({ className, size = 20 }: SpinnerProps) {
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <div
        className="animate-spin rounded-full border-2 border-brand-500 border-t-transparent shadow-[0_0_10px_rgba(99,102,241,0.3)]"
        style={{ width: size, height: size }}
      />
    </div>
  );
}
