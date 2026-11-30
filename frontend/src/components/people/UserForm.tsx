import { useState } from 'react';
import { peopleApi, type AccessCredentials, type ManagedProject } from '../../api/client';
import type { User } from '../../types';
import { useAuthStore } from '../../store/authStore';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
export default function UserForm({ person, projects, onClose, onSaved }: { person?: User; projects: ManagedProject[]; onClose: () => void; onSaved: (credentials?: AccessCredentials) => void }) {
  const global = useAuthStore(s => s.user?.accountRole === 'global_admin');
  const [name,setName] = useState(person?.name || ''); const [email,setEmail] = useState(person?.email || ''); const [color,setColor] = useState(person?.avatarColor || '#4F46E5');
  const [selected,setSelected] = useState<Record<string,string>>({}); const [busy,setBusy] = useState(false); const [error,setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try {
      if (person) { await peopleApi.edit(person.id,{ name,email,avatarColor:color }); onSaved(); }
      else { const result = await peopleApi.create({ name,email,avatarColor:color,memberships:Object.entries(selected).map(([boardId,role]) => ({ boardId,role })) }); onSaved(result); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save account'); }
    finally { setBusy(false); }
  };
  return <Modal isOpen onClose={onClose} title={person ? 'Edit user account' : 'Create user account'}><form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>{error && <p role="alert" className="text-red-700">{error}</p>}<Input label="Full name" value={name} maxLength={100} onChange={e => setName(e.target.value)} required autoFocus /><Input label="Email address" type="email" value={email} onChange={e => setEmail(e.target.value)} required /><Input label="Avatar color" type="color" value={color} onChange={e => setColor(e.target.value)} />
  {!person && <fieldset className="space-y-3"><legend className="font-medium mb-2">Initial projects</legend><p className="text-sm text-slate-500">{global ? 'Optional. Select projects and initial roles.' : 'Choose at least one project you manage.'}</p>{projects.map(project => <div key={project.id} className="flex gap-3 items-center rounded-lg border border-slate-200 p-3"><label className="flex gap-2 flex-1 items-center"><input type="checkbox" checked={!!selected[project.id]} onChange={e => setSelected(current => { const next={...current}; if (e.target.checked) next[project.id]='member'; else delete next[project.id]; return next; })} />{project.name}</label>{selected[project.id] && <select aria-label={`Initial role in ${project.name}`} value={selected[project.id]} onChange={e => setSelected({ ...selected,[project.id]:e.target.value })} className="border border-slate-200 rounded px-2 py-1"><option value="member">Member</option><option value="admin">Admin</option><option value="viewer">Viewer</option></select>}</div>)}<p className="text-sm text-slate-500">A temporary password will be shown once. Share it privately; the user chooses a new password at first login.</p></fieldset>}
  <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy} disabled={!name.trim() || !email.trim() || (!person && !global && !Object.keys(selected).length)}>{person ? 'Save changes' : 'Create account'}</Button></div></form></Modal>;
}
