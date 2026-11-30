import BoardFilters, { filterKeys } from '../components/board/BoardFilters';
import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Link, useLocation, useSearchParams, useParams } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Loader2 } from 'lucide-react';
import { useBoardStore } from '../store/boardStore';
import Layout from '../components/Layout';
import BoardHeader from '../components/board/BoardHeader';
import BoardColumn from '../components/board/BoardColumn';
import BoardCard from '../components/board/BoardCard';
import AddColumnForm from '../components/board/AddColumnForm';
import CardModal from '../components/board/CardModal';
import MemberModal from '../components/board/MemberModal';
import type { BoardColumn as ColumnType, Card, Board } from '../types';

type ActiveDrag =
  | { type: 'column'; column: ColumnType }
  | { type: 'card'; card: Card }
  | null;

export default function BoardView() {
  const { id } = useParams<{ id: string }>();
  const { board, loading, error, fetchBoard, reorderColumns, moveCard, clear } = useBoardStore();
  const dragSnapshot = useRef<Board | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag>(null);
  const [params,setParams]=useSearchParams();
  const location=useLocation();
  const selectedCardId=params.get('task');
  const setSelectedCardId=(value:string|null)=>setParams(current=>{const next=new URLSearchParams(current);if(value)next.set('task',value);else next.delete('task');return next;},{state:location.state});
  const filtered=filterKeys.some(k=>Boolean(params.get(k)));
  const returnTo=typeof location.state?.returnTo==='string' && /^\/my-tasks(?:\?|$)/.test(location.state.returnTo)?location.state.returnTo:null;
  const validTask=board?.columns?.some(col=>col.cards?.some(card=>card.id===selectedCardId));
  const [showMembers, setShowMembers] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (id) fetchBoard(id);
    return () => clear();
  }, [id]);

  const columns = useMemo(() => {
    if (!board?.columns) return [];
    if (!filtered) return board.columns;
    const lower=(params.get('search')||'').trim().toLowerCase(),assignee=params.get('assignee'),priority=params.get('priority'),label=params.get('label'),status=params.get('status'),due=params.get('due');
    const today=new Date().toISOString().slice(0,10),end=new Date(`${today}T00:00:00Z`);end.setUTCDate(end.getUTCDate()+7);
    return board.columns.map(col=>({...col,cards:col.cards?.filter(card=>{
      const date=card.dueDate?.slice(0,10);
      return (!lower||card.title.toLowerCase().includes(lower)||card.labels?.some(l=>l.name.toLowerCase().includes(lower)))
        && (!assignee||(assignee==='unassigned'?!card.assignees?.length:card.assignees?.some(u=>u.id===assignee)))
        && (!priority||card.priority===priority)&&(!label||card.labels?.some(l=>l.id===label))&&(!status||col.statusCategory===status)
        && (!due||(due==='none'?!date:due==='today'?date===today:due==='overdue'?col.statusCategory!=='done'&&!!date&&date<today:due==='next7'?col.statusCategory!=='done'&&!!date&&date>=today&&date<end.toISOString().slice(0,10):false));
    })}));
  }, [board?.columns, params, filtered]);

  const columnIds = useMemo(() => columns.map((c) => c.id), [columns]);

  const findColumnByCardId = useCallback(
    (cardId: string): ColumnType | undefined => {
      return board?.columns?.find((col) => col.cards?.some((c) => c.id === cardId));
    },
    [board?.columns]
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      dragSnapshot.current = useBoardStore.getState().board;
      if (filtered) return;
      const { active } = event;
      const data = active.data.current;

      if (data?.type === 'column') {
        setActiveDrag({ type: 'column', column: data.column as ColumnType });
      } else if (data?.type === 'card') {
        setActiveDrag({ type: 'card', card: data.card as Card });
      }
    },
    [filtered]
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (filtered || !over || !board?.columns) return;

      const activeData = active.data.current;
      const overData = over.data.current;

      // Only handle card-over-column or card-over-card
      if (activeData?.type !== 'card') return;

      const activeCardId = active.id as string;
      const sourceCol = findColumnByCardId(activeCardId);
      if (!sourceCol) return;

      let targetColId: string | undefined;

      if (overData?.type === 'card') {
        // Dragging over another card
        const overCol = findColumnByCardId(over.id as string);
        targetColId = overCol?.id;
      } else if (overData?.type === 'column') {
        // Dragging over column droppable
        targetColId = overData.columnId as string;
      } else if (typeof over.id === 'string' && over.id.startsWith('column-droppable-')) {
        targetColId = over.id.replace('column-droppable-', '');
      }

      // If moving to a different column, do optimistic reorder via store
      if (targetColId && targetColId !== sourceCol.id) {
        const targetCol = board.columns.find((c) => c.id === targetColId);
        if (!targetCol) return;

        const overCardIndex = overData?.type === 'card'
          ? (targetCol.cards?.findIndex((c) => c.id === over.id) ?? 0)
          : (targetCol.cards?.length ?? 0);

        // Optimistic local update (moveCard does this too, but we need it here for visual feedback)
        const activeCard = sourceCol.cards?.find((c) => c.id === activeCardId);
        if (!activeCard) return;

        // Only update if card is actually in source col still
        if (!sourceCol.cards?.some((c) => c.id === activeCardId)) return;

        const newColumns = board.columns.map((col) => {
          if (col.id === sourceCol.id) {
            return { ...col, cards: col.cards?.filter((c) => c.id !== activeCardId) };
          }
          if (col.id === targetColId) {
            const cards = [...(col.cards || [])];
            cards.splice(overCardIndex, 0, { ...activeCard, columnId: targetColId! });
            return { ...col, cards: cards.map((c, i) => ({ ...c, position: i })) };
          }
          return col;
        });
        useBoardStore.setState({ board: { ...board, columns: newColumns } });
      }
    },
    [board, findColumnByCardId, filtered]
  );

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      setActiveDrag(null);
      const { active, over } = event;
      if (filtered || !over || !board?.columns) {
        if (dragSnapshot.current) useBoardStore.getState().setBoard(dragSnapshot.current);
        return;
      }

      const activeData = active.data.current;

      // Column reorder
      if (activeData?.type === 'column') {
        if (active.id !== over.id) {
          const oldIndex = columnIds.indexOf(active.id as string);
          const newIndex = columnIds.indexOf(over.id as string);
          if (oldIndex !== -1 && newIndex !== -1) {
            const newOrder = arrayMove(columnIds, oldIndex, newIndex);
            await reorderColumns(newOrder).catch(() => {});
          }
        }
        return;
      }

      // Card reorder or move
      if (activeData?.type === 'card') {
        const cardId = active.id as string;
        const overData = over.data.current;

        // Find where the card currently is (after dragOver optimistic updates)
        const currentCol = board.columns.find((col) => col.cards?.some((c) => c.id === cardId));
        if (!currentCol) return;

        let targetPosition: number;
        if (overData?.type === 'card') {
          targetPosition = currentCol.cards?.findIndex((c) => c.id === over.id) ?? 0;
        } else {
          targetPosition = currentCol.cards?.findIndex((c) => c.id === cardId) ?? 0;
        }

        // Call API to persist
        await moveCard(cardId, currentCol.id, targetPosition).catch(() => {});
      }
    },
    [board, columnIds, reorderColumns, moveCard, filtered]
  );

  const handleMembersChange = (members: typeof board extends null ? never : NonNullable<typeof board>['members']) => {
    if (board) {
      useBoardStore.setState({ board: { ...board, members: members as NonNullable<typeof board['members']> } });
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      </Layout>
    );
  }

  if (error || !board) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-slate-500 mb-2">{error || 'Board not found'}</p>
            <a href="/" className="text-blue-600 text-sm hover:underline">Back to dashboard</a>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="board-breadcrumb"><Link to={returnTo||'/projects'}>{returnTo?'Back to My Tasks':'Projects'}</Link><span>/ {board.name}</span></div>
      <BoardHeader
        board={board}
        onOpenMembers={() => setShowMembers(true)}
      />

      <BoardFilters board={board}/>
      {selectedCardId&&!validTask&&<div role="alert" className="people-error m-4">This task is not available in this project. <button onClick={()=>setSelectedCardId(null)}>Dismiss</button></div>}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 board-columns">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={() => { if (dragSnapshot.current) useBoardStore.getState().setBoard(dragSnapshot.current); setActiveDrag(null); }}
        >
          <div className="flex gap-4 h-full items-start">
            <SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
              {columns.map((column) => (
                <BoardColumn
                  key={column.id}
                  column={column}
                  onCardClick={setSelectedCardId}
                  dragDisabled={filtered}
                  totalCount={board.columns?.find(c=>c.id===column.id)?.cards?.length || 0}
                />
              ))}
            </SortableContext>
            <AddColumnForm />
          </div>

          <DragOverlay dropAnimation={null}>
            {activeDrag?.type === 'column' && (
              <div className="drag-overlay bg-slate-100 rounded-xl w-72 p-3 opacity-90">
                <div className="flex items-center gap-2">
                  <div
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: activeDrag.column.color || '#94a3b8' }}
                  />
                  <span className="text-sm font-semibold text-slate-700">{activeDrag.column.name}</span>
                  <span className="text-xs text-slate-400">{activeDrag.column.cards?.length || 0} cards</span>
                </div>
              </div>
            )}
            {activeDrag?.type === 'card' && (
              <BoardCard
                card={activeDrag.card}
                onClick={() => {}}
                isDragOverlay
              />
            )}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Card detail modal */}
      {selectedCardId && validTask && (
        <CardModal cardId={selectedCardId} onClose={() => setSelectedCardId(null)} />
      )}

      {/* Members modal */}
      <MemberModal
        isOpen={showMembers}
        onClose={() => setShowMembers(false)}
        boardId={board.id}
        members={board.members || []}
        onMembersChange={handleMembersChange}
      />
    </Layout>
  );
}
