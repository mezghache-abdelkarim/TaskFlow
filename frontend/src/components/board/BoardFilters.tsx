import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Board } from '../../types';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
export const filterKeys=['search','assignee','priority','label','status','due'] as const;
export default function BoardFilters({board}:{board:Board}) {
  const [params,setParams]=useSearchParams(),[open,setOpen]=useState(false),[draft,setDraft]=useState(new URLSearchParams());
  const active=filterKeys.filter(k=>params.get(k));
  const update=(key:string,value:string,mobile:boolean)=>{const next=new URLSearchParams(mobile?draft:params);if(value)next.set(key,value);else next.delete(key);if(mobile)setDraft(next);else setParams(next,{replace:true});};
  const fields=(mobile=false)=>{const values=mobile?draft:params;return <div className="board-filter-fields">
    <label className="filter-label">Search<input aria-label="Filter tasks" placeholder="Title or label" value={values.get('search')||''} onChange={e=>update('search',e.target.value,mobile)}/></label>
    <label className="filter-label">Assignee<select aria-label="Assignee" value={values.get('assignee')||''} onChange={e=>update('assignee',e.target.value,mobile)}><option value="">Anyone</option><option value="unassigned">Unassigned</option>{board.members?.map(m=><option key={m.id} value={m.userId}>{m.user?.name||'User'}</option>)}</select></label>
    <label className="filter-label">Priority<select aria-label="Priority" value={values.get('priority')||''} onChange={e=>update('priority',e.target.value,mobile)}><option value="">Any priority</option>{['low','medium','high','urgent'].map(p=><option key={p}>{p}</option>)}</select></label>
    <label className="filter-label">Label<select aria-label="Label" value={values.get('label')||''} onChange={e=>update('label',e.target.value,mobile)}><option value="">Any label</option>{board.labels?.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
    <label className="filter-label">Status<select aria-label="Status" value={values.get('status')||''} onChange={e=>update('status',e.target.value,mobile)}><option value="">Any status</option><option value="todo">To do</option><option value="active">Active</option><option value="done">Done</option></select></label>
    <label className="filter-label">Due date<select aria-label="Due date" value={values.get('due')||''} onChange={e=>update('due',e.target.value,mobile)}><option value="">Any date</option><option value="overdue">Overdue</option><option value="today">Today</option><option value="next7">Next 7 days</option><option value="none">No date</option></select></label>
  </div>;};
  const clear=()=>{const next=new URLSearchParams(params);filterKeys.forEach(k=>next.delete(k));setParams(next,{replace:true});};
  const label=(key:string,value:string)=>key==='assignee'?(board.members?.find(m=>m.userId===value)?.user?.name||value):key==='label'?(board.labels?.find(l=>l.id===value)?.name||value):key==='due'?({next7:'Next 7 days',none:'No date'}[value]||value):value;
  return <section className="board-filter-bar" aria-label="Board filters"><div className="desktop-board-filters">{fields()}</div><Button variant="secondary" className="mobile-filter-trigger" onClick={()=>{setDraft(new URLSearchParams(params));setOpen(true);}}>Filters{active.length?` (${active.length})`:''}</Button>{active.length>0&&<><div className="filter-chips">{active.map(key=><button key={key} onClick={()=>update(key,'',false)} aria-label={`Remove ${key} filter`}>{key}: {label(key,params.get(key)!)} <span aria-hidden="true">×</span></button>)}<button onClick={clear}>Clear all</button></div><p className="filter-hint" role="status">Drag and reordering are paused while filters are active. Clear filters to drag, or use Move in task details.</p></>}<Modal isOpen={open} onClose={()=>setOpen(false)} title="Filter board tasks">{fields(true)}<div className="dialog-actions mt-6"><Button variant="ghost" onClick={()=>{const next=new URLSearchParams(draft);filterKeys.forEach(k=>next.delete(k));setDraft(next);}}>Reset</Button><Button onClick={()=>{setParams(draft,{replace:true});setOpen(false);}}>Apply filters</Button></div></Modal></section>;
}
