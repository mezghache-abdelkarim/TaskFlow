import { useDialog } from './useDialog';
import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const sizeClasses = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
};

export default function Modal({ isOpen, onClose, title, children, size = 'md' }: ModalProps) {
  const dialogRef = useDialog(isOpen, onClose);
  const titleId = useId();

  if (!isOpen) return null;

  return createPortal(
    <div className="modal-overlay fixed inset-0 z-50 flex items-start justify-center pt-[5vh] px-4 pb-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} aria-label={title ? undefined : 'Dialog'} tabIndex={-1}
        className={`modal-content relative bg-white rounded-xl shadow-2xl w-full ${sizeClasses[size]}
          max-h-[90vh] overflow-y-auto z-10`}
      >
        {title && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        {!title && (
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute top-3 right-3 p-1 rounded-lg hover:bg-slate-100 text-slate-400
              hover:text-slate-600 transition-colors z-10"
          >
            <X className="h-5 w-5" />
          </button>
        )}
        <div className={title ? 'p-6' : 'p-6 pt-10'}>{children}</div>
      </div>
    </div>,
    document.body
  );
}
