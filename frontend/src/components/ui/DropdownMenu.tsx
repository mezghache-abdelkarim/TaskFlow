import { useState, useEffect, useRef, cloneElement, type ReactElement, type ReactNode, type ButtonHTMLAttributes } from 'react';
interface DropdownMenuProps { trigger: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>; children: ReactNode; align?: 'left' | 'right'; upward?: boolean; }
export default function DropdownMenu({ trigger, children, align = 'right', upward = false }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const handler = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);
  const restore = () => { setOpen(false); ref.current?.querySelector('button')?.focus(); };
  return <div ref={ref} className="relative" onKeyDown={e => {
    if (e.key === 'Escape') { e.stopPropagation(); restore(); }
    if (e.key === 'Tab') setOpen(false);
    if (open && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const items = Array.from(ref.current!.querySelectorAll<HTMLElement>('[role="menuitem"]'));
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  }}>{cloneElement(trigger, { 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-label': trigger.props['aria-label'] || 'Column actions', onClick: () => setOpen(!open), onKeyDown: e => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } } })}{open && <div role="menu" className={`absolute z-30 ${upward ? 'bottom-full mb-1' : 'mt-1'} min-w-[160px] rounded-lg border border-slate-200 bg-white shadow-lg py-1 ${align === 'right' ? 'right-0' : 'left-0'}`} onClick={restore}>{children}</div>}</div>;
}
export function DropdownItem({ children, onClick, danger = false }: { children: ReactNode; onClick?: () => void; danger?: boolean }) {
  return <button role="menuitem" onClick={onClick} className={`w-full text-left px-3 py-2 text-sm ${danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50'}`}>{children}</button>;
}
