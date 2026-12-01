import { useEffect,useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { boardsApi } from '../api/client';
import type { Board } from '../types';
import Layout from '../components/Layout';
import Button from '../components/ui/Button';
import PageHeader from '../components/workspace/PageHeader';
import { ErrorState,LoadingState } from '../components/workspace/Feedback';
import CreateProjectModal from '../components/projects/CreateProjectModal';
import ProjectCards from '../components/projects/ProjectCards';
export default function Projects(){
  const [boards,setBoards]=useState<Board[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[create,setCreate]=useState(false),[reload,setReload]=useState(0);
  const [params,setParams]=useSearchParams();const search=params.get('search') || '', sort=params.get('sort') || 'recent';
  useEffect(()=>{let stale=false;setLoading(true);boardsApi.list().then(data=>{if(!stale){setBoards(data);setError('');}}).catch(e=>{if(!stale)setError(e.message);}).finally(()=>{if(!stale)setLoading(false);});return()=>{stale=true;};},[reload]);
  const update=(key:string,value:string)=>setParams(current=>{const next=new URLSearchParams(current);if(value)next.set(key,value);else next.delete(key);return next;},{replace:true});
  const visible=boards.filter(b=>b.name.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
  return <Layout><div className="dashboard-page"><PageHeader title="Projects" description="Your shared workspaces, with a clear path to every board." actions={<Button onClick={()=>setCreate(true)}><Plus size={18}/>New project</Button>}/><div className="dashboard-filters"><label className="filter-label">Search projects<input type="search" value={search} onChange={e=>update('search',e.target.value)} placeholder="Project name"/></label><label className="filter-label">Sort projects<select value={sort} onChange={e=>update('sort',e.target.value)}><option value="recent">Most recently created</option><option value="name">Name</option></select></label><span className="text-sm text-slate-500 ml-auto">{visible.length} projects</span></div>{error?<ErrorState message={error} onRetry={()=>setReload(reload+1)}/>:loading?<LoadingState label="Loading projects…"/>:<><ProjectCards boards={visible} onCreate={()=>setCreate(true)}/>{!visible.length&&<p className="mt-5 text-slate-500">{search?'No projects match this search.':'Create your first project to start collaborating.'}</p>}</>}{create&&<CreateProjectModal onClose={()=>setCreate(false)}/>}</div></Layout>;
}
