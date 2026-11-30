import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { Users,UserRoundX,PanelsTopLeft,KeyRound } from 'lucide-react';
import { workspaceApi,type AdminOverview } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { actionLabel } from '../components/people/format';
import Layout from '../components/Layout';
import PageHeader from '../components/workspace/PageHeader';
import { ErrorState,LoadingState,EmptyState } from '../components/workspace/Feedback';
export default function Admin(){
  const global=useAuthStore(s=>s.user?.accountRole==='global_admin');
  const [data,setData]=useState<AdminOverview|null>(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{if(!global)return;let stale=false;workspaceApi.overview().then(value=>{if(!stale){setData(value);setError('');}}).catch(e=>{if(!stale)setError(e.message);});return()=>{stale=true;};},[global,reload]);
  return <Layout><div className="dashboard-page"><PageHeader eyebrow="ADMINISTRATION" title="Admin overview" description="A clear view of accounts and projects, with the right access boundaries."/>{!global?<ErrorState message="Global administrator permission required."/>:error?<ErrorState message={error} onRetry={()=>setReload(reload+1)}/>:!data?<LoadingState label="Loading administration…"/>:<>
    <div className="stat-grid">{[{label:'Active users',value:data.counts.activeUsers,Icon:Users},{label:'Inactive users',value:data.counts.inactiveUsers,Icon:UserRoundX},{label:'Projects',value:data.counts.projects,Icon:PanelsTopLeft},{label:'Awaiting password setup',value:data.counts.awaitingPasswordSetup,Icon:KeyRound}].map(({label,value,Icon})=><section key={label} className="stat-card"><div className="flex justify-between items-start gap-3"><p className="text-sm text-slate-500">{label}</p><span className="stat-icon indigo"><Icon size={19}/></span></div><p className="stat-value" data-testid={`admin-${label.toLowerCase().replaceAll(' ','-')}`}>{value}</p></section>)}</div>
    <div className="analytics-grid"><Link className="panel admin-shortcut" to="/people"><Users size={26}/><h2>Manage people</h2><p>Create accounts, review workload, and manage safe departures.</p><span>Open People</span></Link><Link className="panel admin-shortcut" to="/admin/projects"><PanelsTopLeft size={26}/><h2>Browse project directory</h2><p>Review owners and project metadata. Board settings still require project permissions.</p><span>View all projects</span></Link></div>
    <section className="panel"><div className="panel-heading"><h2>Recent account activity</h2><span className="text-xs text-slate-500">Latest 20 events</span></div>{data.activity.length?<div className="audit-list">{data.activity.map(event=><div key={event.id} className="audit-row"><span className="audit-mark" aria-hidden="true"/><div><p className="font-medium text-sm">{actionLabel(event.action)}</p><p className="text-sm text-slate-500">{event.actorName} · <Link className="text-indigo-600 hover:underline" to={`/people/${event.targetId}`}>{event.targetName}</Link></p></div><time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time></div>)}</div>:<EmptyState title="No account activity yet" description="Account changes will appear here as your team gets started."/>}</section>
  </>}</div></Layout>;
}
