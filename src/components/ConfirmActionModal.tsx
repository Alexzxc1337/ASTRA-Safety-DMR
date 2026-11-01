import React, { useEffect } from 'react';
import { Trash2, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { ConfirmDialogConfig } from '../utils/confirmLogic';

interface ConfirmActionModalProps {
  dialog: ConfirmDialogConfig | null;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  dialog,
  onCancel,
}) => {
  useEffect(() => {
    if (!dialog) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog, onCancel]);

  if (!dialog) return null;

  const isDanger = dialog.variant === 'danger';
  const isWarning = dialog.variant === 'warning';

  const iconBoxClasses = isDanger
    ? 'bg-red-600 text-white'
    : isWarning
    ? 'bg-amber-600 text-white'
    : 'bg-emerald-600 text-white';

  const confirmBtnClasses = isDanger
    ? 'bg-red-600 hover:bg-red-700 active:bg-red-800 text-white'
    : isWarning
    ? 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white'
    : 'bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white';

  return (
    <div
      data-testid="confirm-action-modal"
      data-allow-when-locked="true"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-[60] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-[330px] sm:max-w-[360px] w-full overflow-hidden shadow-2xl">
        {/* Compact Native-App Header */}
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconBoxClasses}`}
            >
              {isDanger ? (
                <Trash2 className="w-4 h-4" />
              ) : isWarning ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
            <h2
              id="confirm-modal-title"
              className="text-sm font-bold tracking-tight truncate"
            >
              {dialog.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Message & Action Buttons */}
        <div className="p-4 space-y-3.5">
          <p
            id="confirm-modal-desc"
            className="text-xs sm:text-sm text-slate-700 leading-relaxed"
          >
            {dialog.message}
          </p>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              data-testid="confirm-modal-cancel-btn"
              onClick={onCancel}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-bold text-slate-700 transition-colors cursor-pointer"
            >
              {dialog.cancelLabel || 'Cancel'}
            </button>

            <button
              type="button"
              data-testid="confirm-modal-confirm-btn"
              onClick={() => {
                dialog.onConfirm();
                onCancel();
              }}
              className={`min-h-[40px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${confirmBtnClasses}`}
            >
              {dialog.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
