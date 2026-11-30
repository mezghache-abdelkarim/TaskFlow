import { useBoardAccess } from '../useBoardAccess';
import { useBoardStore } from '../../store/boardStore';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, MessageSquare, CheckSquare } from 'lucide-react';
import type { Card } from '../../types';
import { PriorityBadge } from '../ui/Badge';
import Avatar from '../ui/Avatar';

interface BoardCardProps {
  card: Card;
  onClick: () => void;
  isDragOverlay?: boolean;
  dragDisabled?: boolean;
}

export default function BoardCard({ card, onClick, isDragOverlay = false, dragDisabled = false }: BoardCardProps) {
  const { canEdit } = useBoardAccess();
  const done = useBoardStore(s => s.board?.columns?.find(c => c.id === card.columnId)?.statusCategory === 'done');
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: 'card', card },
    disabled: isDragOverlay || !canEdit || dragDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const isOverdue = !done && card.dueDate && card.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10);
  const checklistTotal = card.checklistProgress?.total || 0;
  const checklistCompleted = card.checklistProgress?.completed || 0;
  const hasLabels = card.labels && card.labels.length > 0;
  const hasAssignees = card.assignees && card.assignees.length > 0;
  const commentCount = card.commentCount || 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      data-drag-disabled={dragDisabled || !canEdit} role="button" aria-disabled={false} tabIndex={0} aria-label={`Open task ${card.title}`}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onClick(); } else listeners?.onKeyDown?.(e); }}
      onClick={(e) => {
        e.stopPropagation();
        if (!isDragging) onClick();
      }}
      className={`kanban-card bg-white rounded-lg border border-slate-200 p-3 cursor-pointer
        ${isDragOverlay ? 'drag-overlay' : ''} ${isDragging ? 'shadow-none' : 'shadow-sm'}`}
    >
      {/* Labels */}
      {hasLabels && (
        <div className="flex flex-wrap gap-1 mb-2">
          {card.labels!.map((label) => (
            <span
              key={label.id}
              className="h-1.5 w-8 rounded-full"
              style={{ backgroundColor: label.color }}
              title={label.name}
            />
          ))}
        </div>
      )}

      {/* Title */}
      <p className="text-sm text-slate-800 font-medium leading-snug mb-2">{card.title}</p>

      {/* Metadata row */}
      <div className="flex items-center flex-wrap gap-2">
        <PriorityBadge priority={card.priority} />

        {card.dueDate && (
          <span
            className={`inline-flex items-center gap-1 text-xs font-medium
              ${isOverdue ? 'text-red-600 bg-red-50 px-1.5 py-0.5 rounded' : 'text-slate-500'}`}
          >
            <Calendar className="h-3 w-3" />
            {new Date(card.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>
        )}

        {commentCount > 0 && (
          <span className="inline-flex items-center gap-0.5 text-xs text-slate-400">
            <MessageSquare className="h-3 w-3" />
            {commentCount}
          </span>
        )}

        {checklistTotal > 0 && (
          <span
            className={`inline-flex items-center gap-0.5 text-xs
              ${checklistCompleted === checklistTotal ? 'text-green-600' : 'text-slate-400'}`}
          >
            <CheckSquare className="h-3 w-3" />
            {checklistCompleted}/{checklistTotal}
          </span>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Assignees */}
        {hasAssignees && (
          <div className="flex -space-x-1.5">
            {card.assignees!.slice(0, 3).map((user) => (
              <Avatar key={user.id} name={user.name} color={user.avatarColor} size="sm" />
            ))}
            {card.assignees!.length > 3 && (
              <span className="h-6 w-6 rounded-full bg-slate-200 text-xs font-medium text-slate-500
                inline-flex items-center justify-center">
                +{card.assignees!.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Checklist progress bar */}
      {checklistTotal > 0 && (
        <div className="mt-2 h-1 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              checklistCompleted === checklistTotal ? 'bg-green-500' : 'bg-blue-500'
            }`}
            style={{ width: `${(checklistCompleted / checklistTotal) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
