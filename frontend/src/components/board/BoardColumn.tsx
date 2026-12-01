import { useBoardAccess } from '../useBoardAccess';
import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { MoreHorizontal, Plus, GripVertical } from 'lucide-react';
import type { BoardColumn as ColumnType } from '../../types';
import BoardCard from './BoardCard';
import DropdownMenu, { DropdownItem } from '../ui/DropdownMenu';
import { useBoardStore } from '../../store/boardStore';

interface BoardColumnProps {
  column: ColumnType;
  dragDisabled?: boolean;
  totalCount?: number;
  onCardClick: (cardId: string) => void;
}

export default function BoardColumn({ column, onCardClick, dragDisabled=false, totalCount }: BoardColumnProps) {
  const { canEdit, canManage } = useBoardAccess();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(column.name);
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');
  const { board, updateColumn, deleteColumn, addCard, reorderColumns } = useBoardStore();

  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: column.id,
    disabled: !canManage || dragDisabled,
    data: { type: 'column', column },
  });

  const { setNodeRef: setDroppableRef } = useDroppable({
    id: `column-droppable-${column.id}`,
    disabled: dragDisabled,
    data: { type: 'column', columnId: column.id },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const cards = column.cards || [];
  const cardIds = cards.map((c) => c.id);

  const handleNameSave = async () => {
    if (editName.trim() && editName !== column.name) {
      await updateColumn(column.id, { name: editName.trim() });
    }
    setIsEditing(false);
  };

  const handleAddCard = async () => {
    if (!newCardTitle.trim()) return;
    try {
      await addCard(column.id, newCardTitle.trim());
      setNewCardTitle('');
      setIsAddingCard(false);
    } catch {
      // Error handled in store
    }
  };

  const handleDelete = async () => {
    if (confirm(`Delete column "${column.name}" and all its cards?`)) {
      await deleteColumn(column.id);
    }
  };

  return (
    <div
      ref={setSortableRef}
      style={style}
      className="column-container flex flex-col bg-slate-100 rounded-xl w-72 shrink-0 max-h-full"
    >
      {/* Column Header */}
      <div className="flex items-center gap-2 px-3 py-3">
        <button
          disabled={!canManage || dragDisabled}
          aria-label={`Reorder column ${column.name}`}
          className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 shrink-0"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div
          className="h-3 w-3 rounded-full shrink-0"
          style={{ backgroundColor: column.color || '#94a3b8' }}
        />
        {isEditing ? (
          <input
            autoFocus
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleNameSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleNameSave();
              if (e.key === 'Escape') { setEditName(column.name); setIsEditing(false); }
            }}
            className="flex-1 text-sm font-semibold bg-white border border-blue-400 rounded px-1 py-0.5
              focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        ) : (
          <span
            className="flex-1 text-sm font-semibold text-slate-700 cursor-pointer editable-field truncate"
            onDoubleClick={() => { if (canManage) { setEditName(column.name); setIsEditing(true); } }}
          >
            {column.name}
          </span>
        )}
        <span className="text-xs text-slate-400 font-medium">{dragDisabled?`${cards.length}/${totalCount}`:cards.length}</span>
        {canManage && <DropdownMenu
          trigger={
            <button className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          }
        >
          <DropdownItem onClick={() => { setEditName(column.name); setIsEditing(true); }}>
            Rename
          </DropdownItem>
          <DropdownItem onClick={handleDelete} danger>
            Delete column
          </DropdownItem>
        </DropdownMenu>}
      </div>

      {canManage && <div className="px-3 pb-3 space-y-2"><label className="text-xs text-slate-500 block">Status category<select aria-label={`Status category for ${column.name}`} className="w-full bg-white border border-slate-200 rounded p-1.5 mt-1 text-sm" value={column.statusCategory} onChange={e => { void updateColumn(column.id, { statusCategory: e.target.value as ColumnType['statusCategory'] }).catch(() => {}); }}><option value="todo">To do</option><option value="active">Active</option><option value="done">Done</option></select></label><label className="block text-xs text-slate-500">Column position<select className="ml-2 border border-slate-200 bg-white rounded p-1 text-sm" disabled={dragDisabled} aria-label={`Position for ${column.name}`} value={column.position} onChange={e => { const ids = board!.columns!.map(c => c.id).filter(id => id !== column.id); ids.splice(Number(e.target.value), 0, column.id); void reorderColumns(ids).catch(() => {}); }}>{board?.columns?.map((c, index) => <option key={c.id} value={index}>{index + 1}</option>)}</select></label></div>}
      {/* Cards */}
      <div
        ref={setDroppableRef}
        className="flex-1 overflow-y-auto px-2 pb-2 card-list space-y-2"
      >
        <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <BoardCard key={card.id} card={card} dragDisabled={dragDisabled} onClick={() => onCardClick(card.id)} />
          ))}
        </SortableContext>
        {cards.length === 0 && !isAddingCard && (
          <div className="text-center py-8 text-xs text-slate-400">
            {dragDisabled?'No matching tasks':'No cards yet'}
          </div>
        )}
      </div>

      {/* Add Card */}
      {canEdit && <div className="px-2 pb-2">
        {isAddingCard ? (
          <div className="space-y-2">
            <textarea
              autoFocus
              value={newCardTitle}
              onChange={(e) => setNewCardTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddCard(); }
                if (e.key === 'Escape') { setIsAddingCard(false); setNewCardTitle(''); }
              }}
              placeholder="Enter card title..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm resize-none
                focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
              rows={2}
            />
            <div className="flex gap-2">
              <button
                onClick={handleAddCard}
                className="px-3 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 transition-colors"
              >
                Add
              </button>
              <button
                onClick={() => { setIsAddingCard(false); setNewCardTitle(''); }}
                className="px-3 py-1.5 text-slate-500 text-xs hover:text-slate-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setIsAddingCard(true)}
            className="w-full flex items-center gap-1.5 px-3 py-2 text-sm text-slate-500 hover:text-slate-700
              hover:bg-slate-200 rounded-lg transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add card
          </button>
        )}
      </div>}
    </div>
  );
}
