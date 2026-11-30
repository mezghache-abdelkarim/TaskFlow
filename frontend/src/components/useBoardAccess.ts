import { useAuthStore } from '../store/authStore';
import { useBoardStore } from '../store/boardStore';
export function useBoardAccess() {
  const userId = useAuthStore(s => s.user?.id);
  const role = useBoardStore(s => s.board?.members?.find(m => m.userId === userId)?.role);
  return { role, canEdit: !!role && role !== 'viewer', canManage: role === 'owner' || role === 'admin', isOwner: role === 'owner' };
}
