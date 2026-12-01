import CreateProjectModal from '../components/projects/CreateProjectModal';
import ProjectCards from '../components/projects/ProjectCards';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, PanelsTopLeft, CheckCheck, Activity, Clock3, Users } from 'lucide-react';
import { analyticsApi, boardsApi, type Analytics } from '../api/client';
import type { Board } from '../types';
import { useAuthStore } from '../store/authStore';
import Layout from '../components/Layout';
import Button from '../components/ui/Button';
const statusNames: Record<string, string> = { todo: 'To do', active: 'Active', done: 'Completed' };
function Distribution({ items, total, priority = false }: { items: { label: string; count: number }[]; total: number; priority?: boolean }) {
  return <div className="space-y-5">{items.map((item, i) => <div key={item.label}><div className="flex justify-between text-sm mb-2"><span className="capitalize text-slate-600">{item.label}</span><span className="font-semibold tabular-nums">{item.count}<span className="ml-2 text-xs font-normal text-slate-400">{total ? Math.round(item.count / total * 100) : 0}%</span></span></div><div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="meter" aria-label={item.label} aria-valuemin={0} aria-valuemax={Math.max(total, 1)} aria-valuenow={item.count}><div className={`h-full rounded-full ${priority ? ['bg-emerald-500','bg-indigo-500','bg-amber-500','bg-rose-500'][i] : ['bg-slate-400','bg-indigo-500','bg-emerald-500'][i]}`} style={{ width: `${total ? item.count / total * 100 : 0}%` }} /></div></div>)}</div>;
}
export default function Dashboard() {
  const user = useAuthStore(s => s.user);
  const [boards, setBoards] = useState<Board[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [boardId, setBoardId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  useEffect(() => {
    let stale = false;
    setLoading(true); setError('');
    if (Boolean(from) !== Boolean(to) || (from && from > to)) { setError('Choose both dates with the start on or before the end.'); setLoading(false); return; }
    Promise.all([boardsApi.list(), analyticsApi.get({ boardId, from, to })]).then(([projects, data]) => {
      if (!stale) { setBoards(projects); setAnalytics(data); }
    }).catch(e => { if (!stale) setError(e.message); }).finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [boardId, from, to, reload]);
  const stats = analytics?.summary;
  return <Layout><div className="dashboard-page">
    <div className="page-eyebrow">YOUR WORKSPACE, AT A GLANCE</div>
    <div className="flex flex-wrap items-center justify-between gap-4 mb-7"><div><h1 className="page-title">Let’s make progress{user?.name ? `, ${user.name.split(' ')[0]}` : ''}.</h1><p className="mt-2 text-slate-500">A clear view of your projects and the work that moves them forward.</p></div><Button onClick={() => setShowCreate(true)}><Plus size={18} />New project</Button></div>
    <form className="dashboard-filters" onSubmit={e => e.preventDefault()} aria-label="Analytics filters">
      <label className="filter-label">Project<select aria-label="Project filter" value={boardId} onChange={e => setBoardId(e.target.value)}><option value="">All projects</option>{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label className="filter-label">Created from<input aria-label="Created from" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label className="filter-label">Created through<input aria-label="Created through" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      {(boardId || from || to) && <Button variant="ghost" onClick={() => { setBoardId(''); setFrom(''); setTo(''); }}>Clear filters</Button>}
      <span className="text-xs text-slate-500 sm:ml-auto">Current state · dates in UTC</span>
    </form>
    {error && <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 flex justify-between gap-3 mb-6"><span>{error}</span><button className="font-semibold underline" onClick={() => setReload(reload + 1)}>Retry</button></div>}
    {loading ? <div role="status" aria-label="Loading analytics" className="grid grid-cols-2 xl:grid-cols-4 gap-4">{[0,1,2,3].map(n => <div key={n} className="h-32 rounded-2xl bg-slate-200 animate-pulse" />)}</div> : analytics && !error && <>
      <div className="stat-grid">{[
        { label: 'Total tasks', value: stats!.total, icon: PanelsTopLeft, color: 'indigo', note: `${stats!.todo} ready to start` },
        { label: 'Completed', value: stats!.completed, icon: CheckCheck, color: 'emerald', note: `${stats!.completionRate}% completion rate` },
        { label: 'Active tasks', value: stats!.active, icon: Activity, color: 'indigo', note: 'Work moving forward' },
        { label: 'Overdue', value: stats!.overdue, icon: Clock3, color: 'amber', note: 'Open tasks past their due day' },
      ].map(({ label, value, icon: Icon, color, note }) => <section key={label} className="stat-card"><div className="flex justify-between items-start"><span className="text-sm font-medium text-slate-500">{label}</span><span className={`stat-icon ${color}`}><Icon size={19} /></span></div><p className="stat-value" data-testid={`metric-${label.toLowerCase().replaceAll(' ', '-')}`}>{value}</p><p className="text-xs text-slate-500">{note}</p></section>)}</div>
      {!stats!.total && <p role="status" className="mb-6 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-indigo-800">No tasks in this selection. Create a task or adjust the filters to see progress here.</p>}
      <div className="analytics-grid"><section className="panel"><div className="panel-heading"><h2>Task status</h2><span className="text-xs text-slate-400">{stats!.total} tasks</span></div><Distribution total={stats!.total} items={analytics.statusDistribution.map(s => ({ label: statusNames[s.status], count: s.count }))} /></section><section className="panel"><div className="panel-heading"><h2>Priorities</h2><span className="text-xs text-slate-400">Keep focus where it matters</span></div><Distribution priority total={stats!.total} items={analytics.priorityDistribution.map(p => ({ label: p.priority, count: p.count }))} /></section></div>
      <div className="analytics-grid"><section className="panel"><div className="panel-heading"><h2>Team workload</h2><Users size={18} className="text-slate-400" /></div><p className="text-xs text-slate-500 mb-5">Open tasks per person. Shared tasks count for each assignee.</p><div className="workload-list">{analytics.workload.map(person => <div key={person.id || 'unassigned'} className="flex justify-between items-center border-b border-slate-100 py-3 last:border-0"><span className="text-sm text-slate-600">{person.name}</span><span className="workload-count">{person.count}</span></div>)}</div></section><section className="panel"><div className="panel-heading"><h2>Project progress</h2><span className="text-xs text-slate-400">Completed / total</span></div>{analytics.projects.length ? <div className="space-y-5">{analytics.projects.map(project => <div key={project.id}><div className="flex justify-between gap-3 text-sm mb-2"><Link className="font-medium hover:text-indigo-600" to={`/boards/${project.id}`}>{project.name}</Link><span className="text-slate-500 tabular-nums">{project.completed}/{project.total} · {project.completionRate}%</span></div><progress className="project-progress" max="100" value={project.completionRate} aria-label={`${project.name} completion`} /></div>)}</div> : <p className="text-slate-500 text-sm">Your next project starts here.</p>}</section></div>
    </>}
    <section id="projects" className="mt-9"><div className="flex items-center justify-between mb-4"><h2 className="text-lg font-semibold tracking-tight">Your projects <span className="ml-2 text-sm font-normal text-slate-400">{boards.length}</span></h2></div><ProjectCards boards={boards} onCreate={() => setShowCreate(true)} /></section>
    <footer className="dashboard-footer">Made for focused teams. Built for steady progress.<span>{analytics ? `Updated ${new Date(analytics.asOf).toLocaleDateString('en-CA', { timeZone: 'UTC' })}` : 'TaskFlow'}</span></footer>
    {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} />}
  </div></Layout>;
}
