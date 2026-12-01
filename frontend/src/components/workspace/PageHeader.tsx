import type { ReactNode } from 'react';
export default function PageHeader({eyebrow,title,description,actions}:{eyebrow?:string;title:string;description:string;actions?:ReactNode}) {
  return <><div className="page-eyebrow">{eyebrow || 'YOUR WORKSPACE'}</div><header className="page-header"><div><h1 className="page-title">{title}</h1><p className="page-description">{description}</p></div>{actions && <div className="page-actions">{actions}</div>}</header></>;
}
