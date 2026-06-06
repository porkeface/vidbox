import { cn } from '../../lib/utils';
import type { Category } from '../../api/videos';

interface CategoryTabsProps {
  categories: Category[];
  activeId: string | null;
  onChange: (id: string | null) => void;
}

export function CategoryTabs({
  categories,
  activeId,
  onChange,
}: CategoryTabsProps) {
  if (categories.length === 0) return null;

  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin no-scrollbar">
      <button
        onClick={() => onChange(null)}
        className={cn(
          'shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-300 transform active:scale-95 cursor-pointer touch-target',
          activeId === null
            ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-500/25'
            : 'bg-surface-2/30 text-gray-400 hover:text-gray-200 border border-white/[0.03] hover:border-white/[0.1] hover:bg-surface-2/60',
        )}
      >
        All Categories
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onChange(cat.id)}
          className={cn(
            'shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-300 transform active:scale-95 cursor-pointer touch-target',
            activeId === cat.id
              ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-500/25'
              : 'bg-surface-2/30 text-gray-400 hover:text-gray-200 border border-white/[0.03] hover:border-white/[0.1] hover:bg-surface-2/60',
          )}
        >
          {cat.name}
        </button>
      ))}
    </div>
  );
}
