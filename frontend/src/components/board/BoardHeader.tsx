import { useState } from 'react';
import { Settings, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Board } from '../../types';
import { useBoardStore } from '../../store/boardStore';
import { useAuthStore } from '../../store/authStore';
import Avatar from '../ui/Avatar';
import { boardsApi } from '../../api/client';

interface BoardHeaderProps {
  board: Board;
  onOpenMembers: () => void;
}

export default function BoardHeader({ board, onOpenMembers }: BoardHeaderProps) {
  const { user } = useAuthStore();
  const { setBoard } = useBoardStore();
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(board.name);

  const isOwnerOrAdmin = board.members?.some(
    (m) => m.userId === user?.id && (m.role === 'owner' || m.role === 'admin')
  );

  const handleSaveName = async () => {
    setEditingName(false);
    if (nameValue.trim() && nameValue !== board.name) {
      try {
        const updated = await boardsApi.update(board.id, { name: nameValue.trim() });
        setBoard({ ...board, ...updated });
      } catch {
        setNameValue(board.name);
      }
    }
  };

  return (
    <div className="bg-white/80 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center gap-4 shrink-0">
      <div className="flex-1 min-w-0">
        {editingName && isOwnerOrAdmin ? (
          <input
            autoFocus
            value={nameValue}
            onChange={(e) => setNameValue(e.target.value)}
            onBlur={handleSaveName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveName();
              if (e.key === 'Escape') { setNameValue(board.name); setEditingName(false); }
            }}
            className="text-lg font-bold text-slate-900 border-b-2 border-blue-500 focus:outline-none bg-transparent"
          />
        ) : (
          <h1
            className={`text-lg font-bold text-slate-900 truncate ${isOwnerOrAdmin ? 'cursor-pointer editable-field' : ''}`}
            onDoubleClick={() => {
              if (isOwnerOrAdmin) { setNameValue(board.name); setEditingName(true); }
            }}
          >
            {board.name}
          </h1>
        )}
        {board.description && (
          <p className="text-xs text-slate-500 truncate mt-0.5">{board.description}</p>
        )}
      </div>

      {/* Members */}
      <div className="flex items-center gap-1">
        <div className="flex -space-x-1.5">
          {board.members?.slice(0, 4).map((m) => (
            m.user && <Avatar key={m.id} name={m.user.name} color={m.user.avatarColor} size="sm" />
          ))}
          {(board.members?.length || 0) > 4 && (
            <span className="h-6 w-6 rounded-full bg-slate-200 text-xs font-medium text-slate-500
              inline-flex items-center justify-center">
              +{(board.members?.length || 0) - 4}
            </span>
          )}
        </div>
        <button
          onClick={onOpenMembers}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          title="Members"
        >
          <Users className="h-4 w-4" />
        </button>
      </div>

      {/* Settings */}
      {isOwnerOrAdmin && (
        <Link
          to={`/boards/${board.id}/settings`}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          title="Board settings"
        >
          <Settings className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
