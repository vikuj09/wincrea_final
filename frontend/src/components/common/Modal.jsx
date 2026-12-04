import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, children, width = 'max-w-lg' }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    if (open) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-ink-950/40" onClick={onClose} />
      <div className={`relative bg-panel w-full ${width} rounded-md shadow-card border border-ink-900/10 max-h-[calc(100dvh-1rem)] sm:max-h-[90dvh] overflow-y-auto`}>
        <div className="flex items-center justify-between gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-ink-900/10 sticky top-0 z-10 bg-panel">
          <h3 className="font-display text-lg min-w-0 break-words">{title}</h3>
          <button onClick={onClose} className="text-ink-700/60 hover:text-ink-900 p-3 shrink-0" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-3 sm:p-5 min-w-0">{children}</div>
      </div>
    </div>
  );
}
