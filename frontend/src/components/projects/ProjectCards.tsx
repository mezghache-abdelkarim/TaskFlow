import { Link } from 'react-router-dom';
import { PanelsTopLeft,Plus } from 'lucide-react';
import type { Board } from '../../types';
export default function ProjectCards({boards,onCreate}:{boards:Board[];onCreate:()=>void}) {
  return <div className="project-grid">{boards.map((board,i)=><Link to={`/boards/${board.id}`} key={board.id} className="project-card"><div className="flex justify-between mb-5"><span className={`project-symbol symbol-${i%3}`}><PanelsTopLeft size={22}/></span></div><h3 className="font-semibold text-slate-800 mb-2">{board.name}</h3><p className="text-sm leading-relaxed text-slate-500 line-clamp-2 min-h-10">{board.description || 'A fresh space for your next big idea.'}</p><div className="flex gap-4 mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500"><span>{board.cardCount || 0} tasks</span><span>{board.memberCount || 0} members</span></div></Link>)}<button className="new-project-card" onClick={onCreate}><span className="rounded-full bg-indigo-50 p-3"><Plus size={22}/></span><span className="font-semibold">Create a project</span><span className="text-sm text-slate-500">Make room for what’s next</span></button></div>;
}
