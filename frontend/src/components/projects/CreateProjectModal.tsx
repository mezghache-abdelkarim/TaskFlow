import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { boardsApi } from '../../api/client';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
export default function CreateProjectModal({onClose}:{onClose:()=>void}) {
  const [name,setName]=useState(''),[description,setDescription]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const navigate=useNavigate();
  return <Modal isOpen onClose={onClose} title="Create project"><form className="space-y-4" onSubmit={async e => { e.preventDefault(); if(!name.trim())return; setBusy(true);setError(''); try { const board=await boardsApi.create({name:name.trim(),description:description.trim() || undefined}); onClose();navigate(`/boards/${board.id}`); } catch(e){setError(e instanceof Error?e.message:'Could not create project');}finally{setBusy(false);} }}>
    <Input label="Project name" required autoFocus maxLength={100} value={name} onChange={e=>setName(e.target.value)} error={error || undefined}/>
    <label className="block text-sm font-medium">Description<textarea className="form-textarea mt-1" rows={3} maxLength={500} value={description} onChange={e=>setDescription(e.target.value)}/></label>
    <div className="dialog-actions"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy} disabled={!name.trim()}>Create project</Button></div>
  </form></Modal>;
}
