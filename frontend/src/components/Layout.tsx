import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, PanelsTopLeft, LogOut, Menu, X } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useBoardStore } from '../store/boardStore';
import Brand from './Brand';
import Avatar from './ui/Avatar';
export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuthStore();
  const board = useBoardStore(s => s.board);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    const listener = (event: Event) => setNotice((event as CustomEvent<string>).detail);
    window.addEventListener('taskflow:error', listener);
    return () => window.removeEventListener('taskflow:error', listener);
  }, []);
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="mobile-header"><NavLink to="/"><Brand /></NavLink><button aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></header>
    {open && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside className={`app-sidebar ${open ? 'is-open' : ''}`} aria-label="Main navigation">
      <NavLink to="/" className="sidebar-brand"><Brand /></NavLink>
      <p className="nav-caption">WORKSPACE</p>
      <nav className="space-y-1">
        <NavLink end to="/" className={({ isActive }) => `nav-item ${isActive ? 'selected' : ''}`} onClick={() => setOpen(false)}><LayoutDashboard size={19} />Overview</NavLink>
        <a href="/#projects" className="nav-item" onClick={() => setOpen(false)}><PanelsTopLeft size={19} />Projects</a>
        {board && <NavLink to={`/boards/${board.id}`} className="nav-item selected" onClick={() => setOpen(false)}><span className="project-initial">{board.name.slice(0, 1)}</span><span className="truncate">{board.name}</span></NavLink>}
      </nav>
      <div className="sidebar-note"><span className="text-indigo-600 font-semibold">A little clarity. A lot of progress.</span><p className="mt-2 text-sm text-slate-500 leading-relaxed">Bring your team, tasks, and next steps into one place.</p></div>
      <div className="sidebar-account">{user && <><Avatar name={user.name} color={user.avatarColor} /><div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate">{user.name}</p><p className="text-xs text-slate-500 truncate">{user.email}</p></div></>}<button aria-label="Log out" onClick={() => { logout(); useBoardStore.getState().clear(); navigate('/login'); }} className="p-2 rounded-lg hover:bg-slate-100"><LogOut size={18} /></button></div>
      <a href="https://aaweb.tech" className="original-credit" target="_blank" rel="noreferrer">Built upon an original idea and codebase from aaweb.tech</a>
    </aside>
    <main id="main-content" className="app-main" tabIndex={-1}>
      {notice && <div role="alert" className="app-notice"><span>{notice}</span><button aria-label="Dismiss error" onClick={() => setNotice('')}><X size={18} /></button></div>}
      {children}
    </main>
  </div>;
}
