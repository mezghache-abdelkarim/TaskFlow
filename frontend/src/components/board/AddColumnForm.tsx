import { useBoardAccess } from '../useBoardAccess';
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useBoardStore } from '../../store/boardStore';

const PRESET_COLORS = [
  '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#06b6d4',
];

export default function AddColumnForm() {
  const { canManage } = useBoardAccess();
  const [category, setCategory] = useState<'todo' | 'active' | 'done'>('todo');
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [loading, setLoading] = useState(false);
  const { addColumn } = useBoardStore();

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await addColumn(name.trim(), color, category);
      setName('');
      setColor(PRESET_COLORS[0]);
      setIsOpen(false);
    } catch {
      // Error handled in store
    } finally {
      setLoading(false);
    }
  };

  if (!canManage) return null;

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-4 py-3 bg-slate-200/60 hover:bg-slate-200 text-slate-500
          hover:text-slate-700 rounded-xl w-72 shrink-0 transition-colors text-sm font-medium"
      >
        <Plus className="h-4 w-4" />
        Add column
      </button>
    );
  }

  return (
    <div className="bg-slate-100 rounded-xl w-72 shrink-0 p-3 space-y-3">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSubmit();
          if (e.key === 'Escape') setIsOpen(false);
        }}
        placeholder="Column name"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm
          focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
      />
      <label className="block text-sm">Status category<select aria-label="New column status category" value={category} onChange={e => setCategory(e.target.value as typeof category)} className="w-full mt-1 border border-slate-300 rounded p-2"><option value="todo">To do</option><option value="active">Active</option><option value="done">Done</option></select></label>
      <div className="flex gap-1.5">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            aria-label={`Column color ${c}`} onClick={() => setColor(c)}
            className={`h-6 w-6 rounded-full transition-all ${
              color === c ? 'ring-2 ring-offset-1 ring-blue-500 scale-110' : 'hover:scale-105'
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleSubmit}
          disabled={loading || !name.trim()}
          className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700
            transition-colors disabled:opacity-50"
        >
          {loading ? 'Adding...' : 'Add'}
        </button>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
