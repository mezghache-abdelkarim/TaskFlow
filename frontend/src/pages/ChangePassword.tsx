import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { authApi } from '../api/client';
import { useAuthStore } from '../store/authStore';
import Brand from '../components/Brand';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
export default function ChangePassword() {
  const { user,token,acceptSession,logout } = useAuthStore();
  const [password,setPassword] = useState(''), [confirm,setConfirm] = useState(''), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  if (!token || !user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to="/" replace />;
  return <div className="min-h-screen auth-background flex items-center justify-center p-4"><div className="w-full max-w-md"><div className="text-center mb-6"><Brand /></div><form className="panel space-y-5" onSubmit={async e => { e.preventDefault(); if (password!==confirm) { setError('Passwords do not match'); return; } setBusy(true); setError(''); try { acceptSession(await authApi.completePassword(password)); } catch(e) { setError(e instanceof Error ? e.message : 'Could not change password'); } finally { setBusy(false); } }}><h1 className="text-xl font-semibold">Choose your password</h1><p className="text-sm text-slate-500">Replace your temporary password to access projects. Use at least eight characters with uppercase, lowercase, and a number.</p>{error && <p role="alert" className="text-red-700">{error}</p>}<Input label="New password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /><Input label="Confirm new password" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e => setConfirm(e.target.value)} /><Button type="submit" loading={busy}>Set password and continue</Button><Button type="button" variant="ghost" onClick={logout}>Sign out</Button></form></div></div>;
}
