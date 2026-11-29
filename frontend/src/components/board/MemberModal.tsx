import TransferModal from '../people/TransferModal';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { X, UserPlus } from 'lucide-react';
import type { BoardMember } from '../../types';
import { membersApi } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

interface MemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
  members: BoardMember[];
  onMembersChange: (members: BoardMember[]) => void;
}

export default function MemberModal({ isOpen, onClose, boardId, members, onMembersChange }: MemberModalProps) {
  const { user: currentUser } = useAuthStore();
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState('');

  const currentUserMember = members.find((m) => m.userId === currentUser?.id);
  const canManage = ['owner', 'admin'].includes(currentUserMember?.role || '');
  const isOwner = currentUserMember?.role === 'owner';

  const handleInvite = async () => {
    if (!email.trim()) return;
    setInviting(true);
    setError('');
    try {
      const newMember = await membersApi.invite(boardId, email.trim(), role);
      onMembersChange([...members, newMember]);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    try {
      const updated = await membersApi.updateRole(boardId, members.find(m => m.id === memberId)!.userId, newRole);
      onMembersChange(members.map((m) => (m.id === memberId ? { ...m, ...updated } : m)));
    } catch {
      // Error
    }
  };

  const handleRemove = (memberId: string) => setRemoveTarget(members.find(m => m.id === memberId)!.userId);
  if (removeTarget) return <TransferModal userId={removeTarget} boardId={boardId} onClose={() => setRemoveTarget(null)} onComplete={() => { onMembersChange(members.filter(m => m.userId !== removeTarget)); setRemoveTarget(null); }} />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Board Members" size="md">
      {/* Invite */}
      {canManage && <div className="mb-6">
        <label className="block text-sm font-medium text-slate-700 mb-2">
          <UserPlus className="h-4 w-4 inline mr-1" />
          Invite member
        </label>
        <div className="flex gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm
              focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
            onKeyDown={(e) => { if (e.key === 'Enter') handleInvite(); }}
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-lg border border-slate-300 px-2 py-2 text-sm
              focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
          >
            <option value="viewer">Viewer</option>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
          <Button onClick={handleInvite} loading={inviting} size="sm">Invite</Button>
        </div>
        {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      </div>

      }
      {/* Members list */}
      <div className="space-y-2">
        {members.map((member) => (
          <div key={member.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50">
            <Avatar
              name={member.user?.name || 'User'}
              color={member.user?.avatarColor}
              size="md"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-700 truncate">{canManage ? <Link to={`/people/${member.userId}`}>{member.user?.name || 'User'}</Link> : member.user?.name || 'User'}</p>
              <p className="text-xs text-slate-400 truncate">{member.user?.email}</p>
            </div>
            {isOwner && member.role !== 'owner' ? (
              <select
                value={member.role}
                onChange={(e) => handleRoleChange(member.id, e.target.value)}
                className="text-xs border border-slate-200 rounded px-2 py-1 focus:outline-none"
              >
                <option value="viewer">Viewer</option>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            ) : (
              <span className="text-xs font-medium text-slate-400 capitalize bg-slate-100 px-2 py-1 rounded">
                {member.role}
              </span>
            )}
            {canManage && member.role !== 'owner' && (
              <button
                onClick={() => handleRemove(member.id)}
                className="p-1 text-slate-400 hover:text-red-500 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}
