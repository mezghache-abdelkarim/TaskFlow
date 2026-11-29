import { useEffect, useRef } from 'react';
export function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) previous.current = document.activeElement as HTMLElement | null;
  wasOpen.current = open;
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const root = document.getElementById('root');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (root) root.inert = true;
    const focusable = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') || []).filter(el => el.getClientRects().length > 0);
    const timer = window.setTimeout(() => { (focusable().find(el => el.hasAttribute('autofocus')) || focusable()[0] || ref.current)?.focus(); }, 0);
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close.current(); }
      if (event.key === 'Tab') {
        const elements = focusable();
        if (!elements.length) { event.preventDefault(); ref.current?.focus(); return; }
        if (event.shiftKey && (document.activeElement === elements[0] || !ref.current?.contains(document.activeElement))) { event.preventDefault(); elements.at(-1)?.focus(); }
        else if (!event.shiftKey && (document.activeElement === elements.at(-1) || !ref.current?.contains(document.activeElement))) { event.preventDefault(); elements[0].focus(); }
      }
    };
    document.addEventListener('keydown', handler);
    return () => { window.clearTimeout(timer); document.removeEventListener('keydown', handler); if (root) root.inert = false; document.body.style.overflow = overflow; previous.current?.focus(); };
  }, [open]);
  return ref;
}
