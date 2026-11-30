import { statusLabel } from './format';
import { useEffect, useState } from 'react';
import { peopleApi, type TransferPreview } from '../../api/client';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
export default function TransferModal({ userId, boardId, onClose, onComplete }: { userId: string; boardId?: string; onClose: () => void; onComplete: () => void }) {
  const [review, setReview] = useState<TransferPreview | null>(null);
  const [tasks, setTasks] = useState<Record<string,string>>({});
  const [owners, setOwners] = useState<Record<string,string>>({});
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [confirmed, setConfirmed] = useState(false);
  const load = () => { setReview(null); setTasks({}); setOwners({}); setConfirmed(false); setError(''); peopleApi.preview(userId,boardId).then(setReview).catch(e => setError(e.message)); };
  useEffect(load,[userId,boardId]);
  const complete = !!review && review.tasks.every(t => tasks[t.id]) && review.projects.filter(p => p.ownerId === userId).every(p => owners[p.id]);
  const submit = async () => {
    if (!review || !complete || !confirmed) return;
    setBusy(true); setError('');
    try { await peopleApi.transfer(userId,{ revision: review.revision, transfers: review.tasks.map(t => ({ cardId:t.id,userId:tasks[t.id] })), ownerships: review.projects.filter(p => p.ownerId === userId).map(p => ({ boardId:p.id,userId:owners[p.id] })) },boardId); onComplete(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Transfer failed'); setConfirmed(false); }
    finally { setBusy(false); }
  };
  return <Modal isOpen onClose={onClose} title={boardId ? 'Transfer work and remove membership' : 'Transfer work and deactivate user'} size="lg"><div className="space-y-5">
    {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-red-700"><p>{error}</p><button className="underline mt-2" onClick={load}>Refresh transfer review</button></div>}
    {!review && !error && <p role="status">Loading assignments and ownership…</p>}
    {review && <><p><strong>{review.user.name}</strong> has {review.tasks.length} assigned tickets across {review.projects.length} affected project(s). All assignments, including completed work, require a replacement. Comments and authorship stay unchanged.</p>
      {review.projects.map(project => { const candidates = review.candidates.filter(c => c.boardId === project.id); const assigned = review.tasks.filter(t => t.boardId === project.id); return <section key={project.id} className="rounded-xl border border-slate-200 p-4 space-y-4"><h3 className="font-semibold">{project.name}</h3>{!candidates.length && (assigned.length > 0 || project.ownerId === userId) && <p role="alert" className="text-amber-800">Add another active member to this project before continuing.</p>}
      {project.ownerId === userId && <label className="block text-sm font-medium">New owner for {project.name}<select aria-label={`New owner for ${project.name}`} className="people-select" value={owners[project.id] || ''} onChange={e => { setOwners({ ...owners,[project.id]:e.target.value }); setConfirmed(false); }}><option value="">Choose new owner</option>{candidates.map(c => <option key={c.userId} value={c.userId}>{c.name}</option>)}</select></label>}
      {!!assigned.length && <label className="block text-sm font-medium">Default replacement for {project.name}<select aria-label={`Default replacement for ${project.name}`} className="people-select" defaultValue="" onChange={e => { const next = { ...tasks }; for (const task of assigned) next[task.id] = e.target.value; setTasks(next); setConfirmed(false); }}><option value="">Choose replacement</option>{candidates.map(c => <option key={c.userId} value={c.userId}>{c.name}</option>)}</select></label>}
      {assigned.map(task => <div key={task.id} className="border-t border-slate-100 pt-3"><p className="text-sm mb-2">{task.title}<span className="ml-2 text-xs text-slate-500">{statusLabel(task.statusCategory)}</span></p><select aria-label={`Replacement for ${task.title}`} className="people-select" value={tasks[task.id] || ''} onChange={e => { setTasks({ ...tasks,[task.id]:e.target.value }); setConfirmed(false); }}><option value="">Choose replacement</option>{candidates.map(c => <option key={c.userId} value={c.userId}>{c.name}{task.assigneeIds.includes(c.userId) ? ' (already assigned)' : ''}</option>)}</select></div>)}</section>; })}
      {!review.projects.length && <p className="rounded-lg bg-slate-50 p-3">No projects or assignments need transferring.</p>}
      <label className="flex gap-3 items-start rounded-xl bg-amber-50 p-4 text-sm"><input type="checkbox" className="mt-1" checked={confirmed} disabled={!complete} onChange={e => setConfirmed(e.target.checked)} /><span>I reviewed the selected replacements and ownership transfers. {boardId ? 'This project access will be removed.' : 'The account will be deactivated and all project access removed.'}</span></label>
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" disabled={!complete || !confirmed} loading={busy} onClick={submit}>{boardId ? 'Transfer and remove' : 'Transfer and deactivate'}</Button></div>
    </>}
  </div></Modal>;
}
