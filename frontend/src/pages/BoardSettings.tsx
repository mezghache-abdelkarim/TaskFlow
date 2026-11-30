import WorkflowSettings from '../components/projects/WorkflowSettings';
import TransferModal from '../components/people/TransferModal';
import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Trash2, Save } from 'lucide-react';
import type { Board, Label, BoardMember } from '../types';
import { boardsApi, labelsApi, membersApi } from '../api/client';
import { useAuthStore } from '../store/authStore';
import Layout from '../components/Layout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Avatar from '../components/ui/Avatar';

const PRESET_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
];

export default function BoardSettings() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [params,setParams]=useSearchParams();
  const tab=params.get('tab')||'general';
  const [saved,setSaved]=useState('');
  const { user: currentUser } = useAuthStore();
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [labels, setLabels] = useState<Label[]>([]);
  const [members, setMembers] = useState<BoardMember[]>([]);

  // Label form
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(PRESET_COLORS[5]);
  const [editingLabel, setEditingLabel] = useState<string | null>(null);
  const [editLabelName, setEditLabelName] = useState('');
  const [editLabelColor, setEditLabelColor] = useState('');

  // Member invite
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (id) loadBoard();
  }, [id]);

  const loadBoard = async () => {
    try {
      const data = await boardsApi.get(id!);
      setBoard(data);
      setName(data.name);
      setDescription(data.description || '');
      setLabels(data.labels || []);
      setMembers(data.members || []);
    } catch {
      // Error
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!board) return;
    setSaving(true);
    try {
      await boardsApi.update(board.id, { name: name.trim(), description: description.trim() });
      setSaved('Project details saved.');
    } catch {
      // Error
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLabel = async () => {
    if (!board || !newLabelName.trim()) return;
    try {
      const label = await labelsApi.create(board.id, { name: newLabelName.trim(), color: newLabelColor });
      setLabels([...labels, label]);
      setNewLabelName('');
    } catch {
      // Error
    }
  };

  const handleUpdateLabel = async (labelId: string) => {
    if (!editLabelName.trim()) return;
    try {
      const updated = await labelsApi.update(board!.id, labelId, { name: editLabelName.trim(), color: editLabelColor });
      setLabels(labels.map((l) => (l.id === labelId ? updated : l)));
      setEditingLabel(null);
    } catch {
      // Error
    }
  };

  const handleDeleteLabel = async (labelId: string) => {
    try {
      if(!confirm('Delete this label from the project and its tasks?'))return;
      await labelsApi.delete(board!.id, labelId);
      setLabels(labels.filter((l) => l.id !== labelId));
    } catch {
      // Error
    }
  };

  const handleInvite = async () => {
    if (!board || !inviteEmail.trim()) return;
    setInviting(true);
    try {
      const member = await membersApi.invite(board.id, inviteEmail.trim(), inviteRole);
      setMembers([...members, member]);
      setInviteEmail('');
    } catch {
      // Error
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: string) => {
    if (!board) return;
    try {
      const updated = await membersApi.updateRole(board.id, members.find(m => m.id === memberId)!.userId, role);
      setMembers(members.map((m) => (m.id === memberId ? { ...m, ...updated } : m)));
    } catch {
      // Error
    }
  };

  const handleRemoveMember = (memberId: string) => setRemoveTarget(members.find(m => m.id === memberId)!.userId);

  const handleDeleteBoard = async () => {
    if (!board || !confirm(`Delete board "${board.name}"? This cannot be undone.`)) return;
    try {
      await boardsApi.delete(board.id);
      navigate('/');
    } catch {
      // Error
    }
  };

  const isOwner = members.some((m) => m.userId === currentUser?.id && m.role === 'owner');

  if (loading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-pulse text-slate-400">Loading settings...</div>
        </div>
      </Layout>
    );
  }

  if (!board) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-slate-500">Board not found</p>
        </div>
      </Layout>
    );
  }

  const canManage = members.some(m => m.userId === currentUser?.id && ['owner', 'admin'].includes(m.role));
  if (!canManage) return <Layout><div className="p-8" role="alert">Project settings require owner or administrator permission.</div></Layout>;

  return (
    <Layout>
      {removeTarget && <TransferModal userId={removeTarget} boardId={board!.id} onClose={() => setRemoveTarget(null)} onComplete={() => { if(removeTarget===currentUser?.id)navigate('/projects'); else setMembers(members.filter(m => m.userId !== removeTarget)); setRemoveTarget(null); }} />}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
          <button
            onClick={() => navigate(`/boards/${board.id}`)}
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to board
          </button>

          <p className="page-eyebrow">{board.name}</p><h1 className="text-2xl font-bold text-slate-900 mb-6">Project settings</h1>
          <nav className="view-tabs" aria-label="Project settings">{[['general','General'],['people','People & roles'],['labels','Labels'],['workflow','Workflow'],['danger','Danger zone']].filter(([key])=>key!=='danger'||isOwner).map(([key,label])=><button key={key} className={tab===key?'selected':''} aria-current={tab===key?'page':undefined} onClick={()=>{setSaved('');setParams({tab:key});}}>{label}</button>)}</nav>

          {/* General */}
          <section hidden={tab!=='general'} className="mb-10">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">General</h2>
            <div className="space-y-4 bg-white rounded-xl border border-slate-200 p-5">
              <Input
                label="Board Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm resize-none
                    focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
                  rows={3}
                />
              </div>
              {saved&&<p role="status" className="save-feedback">{saved}</p>}
              <Button disabled={!name.trim()} onClick={handleSave} loading={saving} size="sm">
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            </div>
          </section>

          {/* Members */}
          <section hidden={tab!=='people'} className="mb-10">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Members</h2>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              {/* Invite */}
              <div className="flex gap-2 mb-4">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  aria-label="Invite by email" placeholder="Invite by email"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm
                    focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
                  onKeyDown={(e) => { if (e.key === 'Enter') handleInvite(); }}
                />
                <select
                  aria-label="Invite role" value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-sm focus:outline-none"
                >
                  <option value="viewer">Viewer</option>
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
                <Button onClick={handleInvite} loading={inviting} size="sm">Invite</Button>
              </div>
              <div className="space-y-2">
                {members.map((member) => (
                  <div key={member.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50">
                    <Avatar name={member.user?.name || 'User'} color={member.user?.avatarColor} size="md" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 truncate">{member.user?.name || 'User'}</p>
                      <p className="text-xs text-slate-400 truncate">{member.user?.email}</p>
                    </div>
                    {member.role !== 'owner' ? (
                      <>
                        {isOwner?<select
                          aria-label={`Role for ${member.user?.name}`}
                          value={member.role}
                          onChange={(e) => handleRoleChange(member.id, e.target.value)}
                          className="text-xs border border-slate-200 rounded px-2 py-1 focus:outline-none"
                        >
                          <option value="viewer">Viewer</option>
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>:<span className="text-xs capitalize">{member.role}</span>}
                        <button aria-label={`Remove ${member.user?.name} from project`}
                          onClick={() => handleRemoveMember(member.id)}
                          className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-400 capitalize bg-slate-100 px-2 py-1 rounded">
                        {member.role}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Labels */}
          <section hidden={tab!=='labels'} className="mb-10">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Labels</h2>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              {/* Create label */}
              <div className="flex gap-2 mb-4 items-end">
                <div className="flex-1">
                  <input
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    placeholder="Label name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm
                      focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
                    onKeyDown={(e) => { if (e.key === 'Enter') handleCreateLabel(); }}
                  />
                </div>
                <div className="flex gap-1">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      aria-label={`Label color ${c}`} onClick={() => setNewLabelColor(c)}
                      className={`h-7 w-7 rounded-full transition-all ${
                        newLabelColor === c ? 'ring-2 ring-offset-1 ring-blue-500 scale-110' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <Button onClick={handleCreateLabel} size="sm" disabled={!newLabelName.trim()}>
                  Add
                </Button>
              </div>
              {/* Label list */}
              <div className="space-y-2">
                {labels.map((label) => (
                  <div key={label.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-50">
                    {editingLabel === label.id ? (
                      <>
                        <input
                          autoFocus
                          value={editLabelName}
                          onChange={(e) => setEditLabelName(e.target.value)}
                          className="flex-1 text-sm border border-slate-300 rounded px-2 py-1 focus:outline-none"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleUpdateLabel(label.id);
                            if (e.key === 'Escape') setEditingLabel(null);
                          }}
                        />
                        <div className="flex gap-1">
                          {PRESET_COLORS.map((c) => (
                            <button
                              key={c}
                              aria-label={`Label color ${c}`} onClick={() => setEditLabelColor(c)}
                              className={`h-5 w-5 rounded-full transition-all ${
                                editLabelColor === c ? 'ring-2 ring-offset-1 ring-blue-500' : ''
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <Button size="sm" onClick={() => handleUpdateLabel(label.id)}>Save</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingLabel(null)}>Cancel</Button>
                      </>
                    ) : (
                      <>
                        <span className="h-4 w-4 rounded-full shrink-0" style={{ backgroundColor: label.color }} />
                        <span className="flex-1 text-sm text-slate-700">{label.name}</span>
                        <button
                          onClick={() => { setEditingLabel(label.id); setEditLabelName(label.name); setEditLabelColor(label.color); }}
                          className="text-xs text-slate-400 hover:text-slate-600"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteLabel(label.id)}
                          className="text-xs text-slate-400 hover:text-red-500"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                ))}
                {labels.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-4">No labels yet</p>
                )}
              </div>
            </div>
          </section>

          {tab==='workflow'&&<WorkflowSettings board={board} onRefresh={loadBoard}/>}
          {/* Danger Zone */}
          {isOwner && <section hidden={tab!=='danger'}>
            <h2 className="text-lg font-semibold text-red-600 mb-4">Danger Zone</h2>
            <div className="bg-white rounded-xl border border-red-200 p-5">
              <p className="text-sm text-slate-600 mb-3">
                Deleting this board will permanently remove all columns, cards, and data.
              </p>
              <Button variant="secondary" className="mb-5" onClick={()=>setRemoveTarget(currentUser!.id)}>Transfer ownership and leave project</Button><br/>
              <Button variant="danger" onClick={handleDeleteBoard}>
                <Trash2 className="h-4 w-4" />
                Delete Board
              </Button>
            </div>
          </section>}
        </div>
      </div>
    </Layout>
  );
}
