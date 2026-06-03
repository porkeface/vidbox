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
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
      <button
        onClick={() => onChange(null)}
        className={cn(
          'shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
          activeId === null
            ? 'bg-brand-600 text-white'
            : 'bg-surface-3 text-gray-400 hover:text-gray-200',
        )}
      >
        All
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onChange(cat.id)}
          className={cn(
            'shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
            activeId === cat.id
              ? 'bg-brand-600 text-white'
              : 'bg-surface-3 text-gray-400 hover:text-gray-200',
          )}
        >
          {cat.name}
        </button>
      ))}
    </div>
  );
}
