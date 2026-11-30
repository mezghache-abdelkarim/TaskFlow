import { create } from 'zustand';
import type { Board, BoardColumn, Card } from '../types';
import { boardsApi, columnsApi, cardsApi } from '../api/client';

let fetchVersion = 0;

interface BoardState {
  board: Board | null;
  loading: boolean;
  error: string | null;
  refreshBoard: () => Promise<void>;
  fetchBoard: (id: string) => Promise<void>;
  addColumn: (name: string, color: string, statusCategory?: BoardColumn['statusCategory']) => Promise<void>;
  updateColumn: (id: string, data: Partial<Pick<BoardColumn, 'name' | 'color' | 'statusCategory'>>) => Promise<void>;
  deleteColumn: (id: string) => Promise<void>;
  reorderColumns: (columnIds: string[]) => Promise<void>;
  addCard: (columnId: string, title: string) => Promise<void>;
  updateCard: (id: string, data: Partial<Pick<Card, 'title' | 'description' | 'priority' | 'dueDate'>>) => Promise<void>;
  deleteCard: (id: string) => Promise<void>;
  moveCard: (cardId: string, targetColumnId: string, position: number) => Promise<void>;
  reorderCards: (columnId: string, cardIds: string[]) => Promise<void>;
  setBoard: (board: Board) => void;
  clear: () => void;
}

export const useBoardStore = create<BoardState>()((set, get) => ({
  board: null,
  loading: false,
  error: null,

  fetchBoard: async (id: string) => {
    const version = ++fetchVersion;
    set({ loading: true, error: null });
    try {
      const board = await boardsApi.get(id);
      // Sort columns and cards by position
      if (board.columns) {
        board.columns.sort((a, b) => a.position - b.position);
        board.columns.forEach((col) => {
          if (col.cards) col.cards.sort((a, b) => a.position - b.position);
        });
      }
      if (version === fetchVersion) set({ board, loading: false });
    } catch (err) {
      if (version === fetchVersion) set({ loading: false, error: err instanceof Error ? err.message : 'Failed to load board' });
    }
  },

  refreshBoard: async () => {
    const id = get().board?.id;
    if (!id) return;
    const board = await boardsApi.get(id);
    if (get().board?.id === id) set({ board });
  },

  addColumn: async (name: string, color: string, statusCategory = 'todo') => {
    const { board } = get();
    if (!board) return;
    try {
      const column = await columnsApi.create(board.id, { name, color, statusCategory });
      column.cards = [];
      set({
        board: {
          ...board,
          columns: [...(board.columns || []), column],
        },
      });
    } catch (err) {
      console.error('Failed to add column:', err);
      throw err;
    }
  },

  updateColumn: async (id: string, data) => {
    const { board } = get();
    if (!board) return;
    try {
      const updated = await columnsApi.update(board.id, id, data);
      set({
        board: {
          ...board,
          columns: board.columns?.map((col) =>
            col.id === id ? { ...col, ...updated } : col
          ),
        },
      });
    } catch (err) {
      console.error('Failed to update column:', err);
      throw err;
    }
  },

  deleteColumn: async (id: string) => {
    const { board } = get();
    if (!board) return;
    try {
      await columnsApi.delete(board.id, id);
      set({
        board: {
          ...board,
          columns: board.columns?.filter((col) => col.id !== id),
        },
      });
    } catch (err) {
      console.error('Failed to delete column:', err);
      throw err;
    }
  },

  reorderColumns: async (columnIds: string[]) => {
    const { board } = get();
    if (!board) return;
    // Optimistic update
    const reordered = columnIds
      .map((id, index) => {
        const col = board.columns?.find((c) => c.id === id);
        return col ? { ...col, position: index } : null;
      })
      .filter((c): c is BoardColumn => c !== null);
    set({ board: { ...board, columns: reordered } });
    try {
      await columnsApi.reorder(board.id, columnIds);
    } catch (err) {
      // Revert on failure
      console.error('Failed to reorder columns:', err);
      const refetched = await boardsApi.get(board.id);
      if (get().board?.id === refetched.id) set({ board: refetched });
      throw err;
    }
  },

  addCard: async (columnId: string, title: string) => {
    const { board } = get();
    if (!board) return;
    try {
      const card = await cardsApi.create(columnId, { title });
      set({
        board: {
          ...board,
          columns: board.columns?.map((col) =>
            col.id === columnId
              ? { ...col, cards: [...(col.cards || []), card] }
              : col
          ),
        },
      });
    } catch (err) {
      console.error('Failed to add card:', err);
      throw err;
    }
  },

  updateCard: async (id: string, data) => {
    const { board } = get();
    if (!board) return;
    try {
      const updated = await cardsApi.update(id, data);
      set({
        board: {
          ...board,
          columns: board.columns?.map((col) => ({
            ...col,
            cards: col.cards?.map((card) =>
              card.id === id ? { ...card, ...updated } : card
            ),
          })),
        },
      });
    } catch (err) {
      console.error('Failed to update card:', err);
      throw err;
    }
  },

  deleteCard: async (id: string) => {
    const { board } = get();
    if (!board) return;
    try {
      await cardsApi.delete(id);
      set({
        board: {
          ...board,
          columns: board.columns?.map((col) => ({
            ...col,
            cards: col.cards?.filter((card) => card.id !== id),
          })),
        },
      });
    } catch (err) {
      console.error('Failed to delete card:', err);
      throw err;
    }
  },

  moveCard: async (cardId: string, targetColumnId: string, position: number) => {
    const { board } = get();
    if (!board) return;

    // Find the card and its source column
    let movedCard: Card | undefined;
    let sourceColumnId: string | undefined;
    for (const col of board.columns || []) {
      const found = col.cards?.find((c) => c.id === cardId);
      if (found) {
        movedCard = found;
        sourceColumnId = col.id;
        break;
      }
    }
    if (!movedCard || !sourceColumnId) return;

    // Optimistic update
    const updatedColumns = board.columns?.map((col) => {
      if (col.id === sourceColumnId && col.id !== targetColumnId) {
        return { ...col, cards: col.cards?.filter((c) => c.id !== cardId) };
      }
      if (col.id === targetColumnId && col.id !== sourceColumnId) {
        const cards = [...(col.cards || [])];
        cards.splice(position, 0, { ...movedCard!, columnId: targetColumnId });
        return { ...col, cards: cards.map((c, i) => ({ ...c, position: i })) };
      }
      if (col.id === sourceColumnId && col.id === targetColumnId) {
        const cards = (col.cards || []).filter((c) => c.id !== cardId);
        cards.splice(position, 0, { ...movedCard!, position });
        return { ...col, cards: cards.map((c, i) => ({ ...c, position: i })) };
      }
      return col;
    });

    set({ board: { ...board, columns: updatedColumns } });

    try {
      await cardsApi.move(cardId, targetColumnId, position);
    } catch (err) {
      console.error('Failed to move card:', err);
      // Revert
      const refetched = await boardsApi.get(board.id);
      if (refetched.columns) {
        refetched.columns.sort((a, b) => a.position - b.position);
        refetched.columns.forEach((col) => {
          if (col.cards) col.cards.sort((a, b) => a.position - b.position);
        });
      }
      if (get().board?.id === refetched.id) set({ board: refetched });
      throw err;
    }
  },

  reorderCards: async (columnId: string, cardIds: string[]) => {
    const { board } = get();
    if (!board) return;

    // Optimistic reorder
    const updatedColumns = board.columns?.map((col) => {
      if (col.id !== columnId) return col;
      const reordered = cardIds
        .map((id, index) => {
          const card = col.cards?.find((c) => c.id === id);
          return card ? { ...card, position: index } : null;
        })
        .filter((c): c is Card => c !== null);
      return { ...col, cards: reordered };
    });

    set({ board: { ...board, columns: updatedColumns } });

    try {
      await cardsApi.reorder(columnId, cardIds);
    } catch (err) {
      await get().refreshBoard();
      throw err;
    }
  },

  setBoard: (board: Board) => set({ board }),

  clear: () => { fetchVersion++; set({ board: null, loading: false, error: null }); },
}));
