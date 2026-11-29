import { useDialog } from '../ui/useDialog';
import { useBoardAccess } from '../useBoardAccess';
import { useState, useEffect } from 'react';
import {
  X, Calendar, MessageSquare, CheckSquare, Tag, Users, Trash2,
  ArrowRightLeft, Plus, Edit2, Clock,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import type { Card, Comment, Checklist, ChecklistItem, ActivityLog } from '../../types';
import { cardsApi, commentsApi, checklistsApi, activityApi } from '../../api/client';
import { useBoardStore } from '../../store/boardStore';
import { useAuthStore } from '../../store/authStore';
import { PriorityBadge } from '../ui/Badge';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';

interface CardModalProps {
  cardId: string;
  onClose: () => void;
}

export default function CardModal({ cardId, onClose }: CardModalProps) {
  const { canEdit } = useBoardAccess();
  const { board, updateCard, deleteCard, moveCard } = useBoardStore();
  const { user: currentUser } = useAuthStore();
  const [card, setCard] = useState<Card | null>(null);
  const [loading, setLoading] = useState(true);
  const dialogRef = useDialog(!loading, onClose);
  const [comments, setComments] = useState<Comment[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Editing states
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [descValue, setDescValue] = useState('');
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [editCommentValue, setEditCommentValue] = useState('');
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [addingChecklist, setAddingChecklist] = useState(false);
  const [addingItemTo, setAddingItemTo] = useState<string | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false);
  const [showLabelDropdown, setShowLabelDropdown] = useState(false);
  const [showMoveDropdown, setShowMoveDropdown] = useState(false);

  const columnName = board?.columns?.find((c) => c.cards?.some((cd) => cd.id === cardId))?.name
    || board?.columns?.find((c) => c.id === card?.columnId)?.name || '';

  useEffect(() => {
    loadCard();
  }, [cardId]);

  useEffect(() => {
    const timeout = window.setTimeout(() => { void useBoardStore.getState().refreshBoard().catch(() => {}); }, 150);
    return () => window.clearTimeout(timeout);
  }, [card, comments]);

  const loadCard = async () => {
    setLoading(true);
    try {
      const [cardData, commentsData] = await Promise.all([
        cardsApi.get(cardId),
        commentsApi.list(cardId),
      ]);
      setCard(cardData);
      setComments(commentsData);
      setTitleValue(cardData.title);
      setDescValue(cardData.description || '');
      if (board) {
        try {
          const activityData = await activityApi.list(board.id, cardId);
          setActivity(activityData);
        } catch {
          // Activity may not be available
        }
      }
    } catch {
      // Error loading card
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTitle = async () => {
    if (!card || !titleValue.trim()) return;
    setEditingTitle(false);
    if (titleValue.trim() !== card.title) {
      await updateCard(card.id, { title: titleValue.trim() });
      setCard({ ...card, title: titleValue.trim() });
    }
  };

  const handleSaveDescription = async () => {
    if (!card) return;
    setEditingDesc(false);
    if (descValue !== (card.description || '')) {
      await updateCard(card.id, { description: descValue });
      setCard({ ...card, description: descValue });
    }
  };

  const handlePriorityChange = async (priority: Card['priority']) => {
    if (!card) return;
    await updateCard(card.id, { priority });
    setCard({ ...card, priority });
  };

  const handleDueDateChange = async (date: string) => {
    if (!card) return;
    const dueDate = date || null;
    await updateCard(card.id, { dueDate });
    setCard({ ...card, dueDate });
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    setSubmittingComment(true);
    try {
      const comment = await commentsApi.create(cardId, newComment.trim());
      setComments([...comments, comment]);
      setNewComment('');
    } catch {
      // Error
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleUpdateComment = async (commentId: string) => {
    if (!editCommentValue.trim()) return;
    try {
      const updated = await commentsApi.update(commentId, editCommentValue.trim());
      setComments(comments.map((c) => (c.id === commentId ? updated : c)));
      setEditingComment(null);
    } catch {
      // Error
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await commentsApi.delete(commentId);
      setComments(comments.filter((c) => c.id !== commentId));
    } catch {
      // Error
    }
  };

  const handleAddChecklist = async () => {
    if (!newChecklistTitle.trim()) return;
    try {
      const checklist = await checklistsApi.create(cardId, newChecklistTitle.trim());
      checklist.items = [];
      setCard(card ? { ...card, checklists: [...(card.checklists || []), checklist] } : null);
      setNewChecklistTitle('');
      setAddingChecklist(false);
    } catch {
      // Error
    }
  };

  const handleDeleteChecklist = async (checklistId: string) => {
    try {
      await checklistsApi.delete(checklistId);
      setCard(card ? { ...card, checklists: card.checklists?.filter((c) => c.id !== checklistId) } : null);
    } catch {
      // Error
    }
  };

  const handleAddChecklistItem = async (checklistId: string) => {
    if (!newItemTitle.trim()) return;
    try {
      const item = await checklistsApi.addItem(checklistId, newItemTitle.trim());
      setCard(card ? {
        ...card,
        checklists: card.checklists?.map((cl) =>
          cl.id === checklistId ? { ...cl, items: [...(cl.items || []), item] } : cl
        ),
      } : null);
      setNewItemTitle('');
      setAddingItemTo(null);
    } catch {
      // Error
    }
  };

  const handleToggleChecklistItem = async (item: ChecklistItem) => {
    try {
      const updated = await checklistsApi.updateItem(item.id, { isCompleted: !item.isCompleted });
      setCard(card ? {
        ...card,
        checklists: card.checklists?.map((cl) => ({
          ...cl,
          items: cl.items?.map((i) => (i.id === item.id ? updated : i)),
        })),
      } : null);
    } catch {
      // Error
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    try {
      await checklistsApi.deleteItem(itemId);
      setCard(card ? {
        ...card,
        checklists: card.checklists?.map((cl) => ({
          ...cl,
          items: cl.items?.filter((i) => i.id !== itemId),
        })),
      } : null);
    } catch {
      // Error
    }
  };

  const handleAddAssignee = async (userId: string) => {
    if (!card) return;
    try {
      await cardsApi.addAssignee(card.id, userId);
      const member = board?.members?.find((m) => m.userId === userId);
      if (member?.user) {
        setCard({ ...card, assignees: [...(card.assignees || []), member.user] });
      }
      setShowAssigneeDropdown(false);
    } catch {
      // Error
    }
  };

  const handleRemoveAssignee = async (userId: string) => {
    if (!card) return;
    try {
      await cardsApi.removeAssignee(card.id, userId);
      setCard({ ...card, assignees: card.assignees?.filter((a) => a.id !== userId) });
    } catch {
      // Error
    }
  };

  const handleAddLabel = async (labelId: string) => {
    if (!card) return;
    try {
      await cardsApi.addLabel(card.id, labelId);
      const label = board?.labels?.find((l) => l.id === labelId);
      if (label) {
        setCard({ ...card, labels: [...(card.labels || []), label] });
      }
      setShowLabelDropdown(false);
    } catch {
      // Error
    }
  };

  const handleRemoveLabel = async (labelId: string) => {
    if (!card) return;
    try {
      await cardsApi.removeLabel(card.id, labelId);
      setCard({ ...card, labels: card.labels?.filter((l) => l.id !== labelId) });
    } catch {
      // Error
    }
  };

  const handleMoveCard = async (targetColumnId: string) => {
    if (!card) return;
    try {
      await moveCard(card.id, targetColumnId, 0);
      setCard({ ...card, columnId: targetColumnId });
      setShowMoveDropdown(false);
    } catch {
      // Error
    }
  };

  const handleDeleteCard = async () => {
    if (!card || !confirm('Delete this card?')) return;
    await deleteCard(card.id);
    onClose();
  };

  if (loading) {
    return createPortal(
      <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center">
        <div className="fixed inset-0 bg-black/50" onClick={onClose} />
        <div className="relative bg-white rounded-xl p-8 z-10">
          <div className="animate-pulse text-slate-400">Loading card...</div>
        </div>
      </div>,
      document.body
    );
  }

  if (!card) {
    return createPortal(
      <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center">
        <div className="fixed inset-0 bg-black/50" onClick={onClose} />
        <div className="relative bg-white rounded-xl p-8 z-10">
          <p className="text-slate-500">Card not found</p>
          <button onClick={onClose} className="mt-2 text-blue-600 text-sm">Close</button>
        </div>
      </div>,
      document.body
    );
  }

  const availableAssignees = board?.members?.filter(
    (m) => !card.assignees?.some((a) => a.id === m.userId)
  ) || [];

  const availableLabels = board?.labels?.filter(
    (l) => !card.labels?.some((cl) => cl.id === l.id)
  ) || [];

  return createPortal(
    <div className="modal-overlay fixed inset-0 z-50 flex items-start justify-center pt-[3vh] px-4 pb-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={card.title} tabIndex={-1} className="modal-content relative bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[94vh] overflow-y-auto z-10">
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close task details"
          className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-slate-100 text-slate-400
            hover:text-slate-600 transition-colors z-10"
        >
          <X className="h-5 w-5" />
        </button>

        <fieldset disabled={!canEdit} className="contents">
        <div className="flex flex-col lg:flex-row">
          {/* Main Content */}
          <div className="flex-1 p-6 min-w-0">
            {/* Column label */}
            <p className="text-sm text-slate-400 mb-1">in column <span className="font-medium text-slate-500">{columnName}</span></p>

            {/* Title */}
            {editingTitle ? (
              <input
                autoFocus
                aria-label="Task title" value={titleValue}
                onChange={(e) => setTitleValue(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveTitle();
                  if (e.key === 'Escape') { setTitleValue(card.title); setEditingTitle(false); }
                }}
                className="w-full text-xl font-bold text-slate-900 border-b-2 border-blue-500 pb-1 mb-4
                  focus:outline-none bg-transparent"
              />
            ) : (
              <h2
                className="text-xl font-bold text-slate-900 mb-4 cursor-pointer editable-field"
                onClick={() => { setTitleValue(card.title); setEditingTitle(true); }}
              >
                {card.title}
              </h2>
            )}

            {/* Priority & Due date row */}
            <div className="flex flex-wrap items-center gap-3 mb-6">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">Priority:</span>
                <select
                  aria-label="Task priority" value={card.priority}
                  onChange={(e) => handlePriorityChange(e.target.value as Card['priority'])}
                  className="text-sm border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="date"
                  aria-label="Task due date"
                  value={card.dueDate ? card.dueDate.split('T')[0] : ''}
                  onChange={(e) => handleDueDateChange(e.target.value)}
                  className="text-sm border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <PriorityBadge priority={card.priority} />
            </div>

            {/* Labels */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <Tag className="h-4 w-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700">Labels</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {card.labels?.map((label) => (
                  <span
                    key={label.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-sm font-medium"
                    style={{ backgroundColor: label.color + '25', color: label.color }}
                  >
                    {label.name}
                    <button
                      aria-label={`Remove label ${label.name}`} onClick={() => handleRemoveLabel(label.id)}
                      className="hover:opacity-70"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <div className="relative">
                  <button
                    aria-label="Add label" onClick={() => setShowLabelDropdown(!showLabelDropdown)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-sm text-slate-500
                      bg-slate-100 hover:bg-slate-200 transition-colors"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                  {showLabelDropdown && availableLabels.length > 0 && (
                    <div className="absolute z-20 mt-1 left-0 bg-white border border-slate-200 rounded-lg shadow-lg py-1 min-w-[150px]">
                      {availableLabels.map((label) => (
                        <button
                          key={label.id}
                          onClick={() => handleAddLabel(label.id)}
                          className="w-full text-left px-3 py-1.5 text-sm hover:bg-slate-50 flex items-center gap-2"
                        >
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: label.color }} />
                          {label.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <Edit2 className="h-4 w-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700">Description</span>
              </div>
              {editingDesc ? (
                <div>
                  <textarea
                    autoFocus
                    aria-label="Task description" value={descValue}
                    onChange={(e) => setDescValue(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm resize-none
                      focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none min-h-[100px]"
                    rows={4}
                  />
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" onClick={handleSaveDescription}>Save</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setDescValue(card.description || ''); setEditingDesc(false); }}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => { setDescValue(card.description || ''); setEditingDesc(true); }}
                  className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3 cursor-pointer hover:bg-slate-100
                    transition-colors min-h-[60px] whitespace-pre-wrap"
                >
                  {card.description || <span className="text-slate-400 italic">Add a description...</span>}
                </div>
              )}
            </div>

            {/* Assignees */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <Users className="h-4 w-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700">Assignees</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {card.assignees?.map((user) => (
                  <div key={user.id} className="flex items-center gap-1.5 bg-slate-100 rounded-full pl-1 pr-2 py-0.5">
                    <Avatar name={user.name} color={user.avatarColor} size="sm" />
                    <span className="text-sm text-slate-700">{user.name}</span>
                    <button aria-label={`Remove assignee ${user.name}`} onClick={() => handleRemoveAssignee(user.id)} className="text-slate-400 hover:text-slate-600">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <div className="relative">
                  <button
                    aria-label="Add assignee" onClick={() => setShowAssigneeDropdown(!showAssigneeDropdown)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm text-slate-500
                      bg-slate-100 hover:bg-slate-200 transition-colors"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                  {showAssigneeDropdown && availableAssignees.length > 0 && (
                    <div className="absolute z-20 mt-1 left-0 bg-white border border-slate-200 rounded-lg shadow-lg py-1 min-w-[180px]">
                      {availableAssignees.map((member) => (
                        <button
                          key={member.id}
                          aria-label={`Assign ${member.user?.name || member.userId}`}
                          onClick={() => member.user && handleAddAssignee(member.userId)}
                          className="w-full text-left px-3 py-1.5 text-sm hover:bg-slate-50 flex items-center gap-2"
                        >
                          {member.user && <Avatar name={member.user.name} color={member.user.avatarColor} size="sm" />}
                          {member.user?.name || member.userId}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Checklists */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">Checklists</span>
                </div>
                <button
                  onClick={() => setAddingChecklist(true)}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  + Add checklist
                </button>
              </div>

              {card.checklists?.map((checklist) => (
                <ChecklistSection
                  key={checklist.id}
                  checklist={checklist}
                  addingItemTo={addingItemTo}
                  newItemTitle={newItemTitle}
                  onSetAddingItemTo={setAddingItemTo}
                  onSetNewItemTitle={setNewItemTitle}
                  onAddItem={handleAddChecklistItem}
                  onToggleItem={handleToggleChecklistItem}
                  onDeleteItem={handleDeleteChecklistItem}
                  onDeleteChecklist={handleDeleteChecklist}
                />
              ))}

              {addingChecklist && (
                <div className="flex gap-2 mt-2">
                  <input
                    autoFocus
                    value={newChecklistTitle}
                    onChange={(e) => setNewChecklistTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddChecklist();
                      if (e.key === 'Escape') { setAddingChecklist(false); setNewChecklistTitle(''); }
                    }}
                    placeholder="Checklist title"
                    className="flex-1 text-sm border border-slate-300 rounded-lg px-3 py-1.5
                      focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <Button size="sm" onClick={handleAddChecklist}>Create checklist</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setAddingChecklist(false); setNewChecklistTitle(''); }}>Cancel</Button>
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <MessageSquare className="h-4 w-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700">Comments</span>
              </div>

              <div className="space-y-3 mb-4">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex gap-2">
                    <Avatar
                      name={comment.user?.name || 'User'}
                      color={comment.user?.avatarColor}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-700">{comment.user?.name || 'User'}</span>
                        <span className="text-sm text-slate-400">
                          {new Date(comment.createdAt).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                          })}
                        </span>
                      </div>
                      {editingComment === comment.id ? (
                        <div className="mt-1">
                          <textarea
                            autoFocus
                            value={editCommentValue}
                            onChange={(e) => setEditCommentValue(e.target.value)}
                            className="w-full text-sm border border-slate-300 rounded-lg px-2 py-1 resize-none
                              focus:outline-none focus:ring-1 focus:ring-blue-500"
                            rows={2}
                          />
                          <div className="flex gap-1 mt-1">
                            <Button size="sm" onClick={() => handleUpdateComment(comment.id)}>Save</Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingComment(null)}>Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm text-slate-600 mt-0.5 whitespace-pre-wrap">{comment.content}</p>
                          {currentUser?.id === comment.userId && (
                            <div className="flex gap-2 mt-1">
                              <button
                                onClick={() => { setEditingComment(comment.id); setEditCommentValue(comment.content); }}
                                className="text-sm text-slate-400 hover:text-slate-600"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteComment(comment.id)}
                                className="text-sm text-slate-400 hover:text-red-600"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {comments.length === 0 && (
                  <p className="text-sm text-slate-400 italic">No comments yet</p>
                )}
              </div>

              <div className="flex gap-2">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm resize-none
                    focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
                  rows={2}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleAddComment();
                  }}
                />
                <Button size="sm" onClick={handleAddComment} loading={submittingComment} className="self-end">
                  Send
                </Button>
              </div>
            </div>

            {/* Activity */}
            {activity.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="h-4 w-4 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">Activity</span>
                </div>
                <div className="space-y-2">
                  {activity.slice(0, 10).map((log) => (
                    <div key={log.id} className="flex items-start gap-2 text-sm text-slate-500">
                      <Avatar name={log.user?.name || 'User'} color={log.user?.avatarColor} size="sm" />
                      <div>
                        <span className="font-medium text-slate-700">{log.user?.name || 'User'}</span>{' '}
                        {log.action} {log.details && <span className="text-slate-400">— {typeof log.details === 'object' ? Object.entries(log.details).map(([k, v]) => `${k}: ${v}`).join(', ') : String(log.details)}</span>}
                        <div className="text-sm text-slate-400 mt-0.5">
                          {new Date(log.createdAt).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:w-52 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 p-4 space-y-2">
            <p className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">Actions</p>

            <div className="relative">
              <button
                onClick={() => setShowMoveDropdown(!showMoveDropdown)}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100
                  rounded-lg transition-colors"
              >
                <ArrowRightLeft className="h-4 w-4" /> Move
              </button>
              {showMoveDropdown && (
                <div className="absolute z-20 mt-1 left-0 right-0 bg-white border border-slate-200 rounded-lg shadow-lg py-1">
                  {board?.columns
                    ?.filter((c) => c.id !== card.columnId)
                    .map((col) => (
                      <button
                        key={col.id}
                        onClick={() => handleMoveCard(col.id)}
                        className="w-full text-left px-3 py-1.5 text-sm hover:bg-slate-50 flex items-center gap-2"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col.color || '#94a3b8' }} />
                        {col.name}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <button
              onClick={handleDeleteCard}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50
                rounded-lg transition-colors"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        </div>
        </fieldset>
      </div>
    </div>,
    document.body
  );
}

// Checklist sub-component
function ChecklistSection({
  checklist,
  addingItemTo,
  newItemTitle,
  onSetAddingItemTo,
  onSetNewItemTitle,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onDeleteChecklist,
}: {
  checklist: Checklist;
  addingItemTo: string | null;
  newItemTitle: string;
  onSetAddingItemTo: (id: string | null) => void;
  onSetNewItemTitle: (title: string) => void;
  onAddItem: (checklistId: string) => void;
  onToggleItem: (item: ChecklistItem) => void;
  onDeleteItem: (itemId: string) => void;
  onDeleteChecklist: (checklistId: string) => void;
}) {
  const items = checklist.items || [];
  const completed = items.filter((i) => i.isCompleted).length;
  const total = items.length;
  const progress = total > 0 ? (completed / total) * 100 : 0;

  return (
    <div className="mb-4 bg-slate-50 rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-slate-700">{checklist.title}</span>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-400">{completed}/{total}</span>
          <button
            onClick={() => onDeleteChecklist(checklist.id)}
            className="text-slate-400 hover:text-red-500"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
      {total > 0 && (
        <div className="h-1.5 bg-slate-200 rounded-full mb-2 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${progress === 100 ? 'bg-green-500' : 'bg-blue-500'}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
      <div className="space-y-1">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-2 group">
            <input
              type="checkbox"
              checked={item.isCompleted}
              onChange={() => onToggleItem(item)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span
              className={`flex-1 text-sm ${item.isCompleted ? 'line-through text-slate-400' : 'text-slate-600'}`}
            >
              {item.title}
            </span>
            <button
              onClick={() => onDeleteItem(item.id)}
              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-opacity"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
      {addingItemTo === checklist.id ? (
        <div className="flex gap-2 mt-2">
          <input
            autoFocus
            value={newItemTitle}
            onChange={(e) => onSetNewItemTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onAddItem(checklist.id);
              if (e.key === 'Escape') { onSetAddingItemTo(null); onSetNewItemTitle(''); }
            }}
            placeholder="Item title"
            className="flex-1 text-sm border border-slate-300 rounded px-2 py-1
              focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button onClick={() => onAddItem(checklist.id)} className="text-sm text-blue-600 font-medium">Add</button>
          <button onClick={() => { onSetAddingItemTo(null); onSetNewItemTitle(''); }} className="text-sm text-slate-400">Cancel</button>
        </div>
      ) : (
        <button
          onClick={() => { onSetAddingItemTo(checklist.id); onSetNewItemTitle(''); }}
          className="mt-1 text-sm text-slate-400 hover:text-slate-600"
        >
          + Add item
        </button>
      )}
    </div>
  );
}
