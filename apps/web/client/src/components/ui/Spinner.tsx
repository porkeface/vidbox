import { cn } from '../../lib/utils';

export function Spinner({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent shadow-[0_0_10px_rgba(99,102,241,0.3)]" />
    </div>
  );
}
