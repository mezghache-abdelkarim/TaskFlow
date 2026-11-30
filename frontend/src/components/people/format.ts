const actions: Record<string,string> = {
  'profile.updated':'Personal profile updated', 'password.changed':'Password changed',
  'card.created':'Created a ticket', 'card.updated':'Updated a ticket', 'card.moved':'Moved a ticket',
  'card.assignee.added':'Assigned a teammate', 'card.assignee.removed':'Removed a ticket assignment',
  'card.assignee.transferred':'Transferred a ticket assignment', 'comment.created':'Added a comment',
  'member.added':'Added a project member', 'member.removed':'Removed project access',
  'board.ownership.transferred':'Transferred project ownership', 'account.created':'Account created',
  'account.updated':'Account details updated', 'account.deactivated':'Account deactivated',
  'account.restored':'Account restored', 'password.completed':'Password setup completed',
  'password.reset':'Temporary access reset', 'membership.added':'Project membership added',
  'membership.removed':'Project membership removed', 'account.admin_bootstrapped':'Global administration granted by operator',
};
export const actionLabel = (action: string) => actions[action] || action.replaceAll(/[._]/g,' ');
export const statusLabel = (status: string) => ({ todo:'To do',active:'Active',done:'Completed' }[status] || status);
