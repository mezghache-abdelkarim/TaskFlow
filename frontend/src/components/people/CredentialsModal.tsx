import { useState } from 'react';
import type { AccessCredentials } from '../../api/client';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
export default function CredentialsModal({ value, onClose }: { value: AccessCredentials; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return <Modal isOpen onClose={onClose} title="Share temporary access"><div className="space-y-4"><p>Share these details privately with the user. The temporary password is shown only in this response.</p><dl className="rounded-xl bg-indigo-50 p-4 space-y-3"><div><dt className="text-sm text-slate-500">Email</dt><dd className="font-medium">{value.user.email}</dd></div><div><dt className="text-sm text-slate-500">Temporary password</dt><dd className="font-mono break-all select-all" data-testid="temporary-password">{value.temporaryPassword}</dd></div><div><dt className="text-sm text-slate-500">Expires</dt><dd>{new Date(value.expiresAt).toLocaleString()}</dd></div></dl><p className="text-sm text-slate-500">They must choose a new password at first login. If these details are lost or expire, a global administrator can reset access.</p><div className="flex justify-end gap-2"><Button variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(`Email: ${value.user.email}\nTemporary password: ${value.temporaryPassword}`); setCopied(true); } catch { setCopied(false); } }}>{copied ? 'Copied' : 'Copy credentials'}</Button><Button onClick={onClose}>Done</Button></div></div></Modal>;
}
