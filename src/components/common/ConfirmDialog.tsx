import React from 'react';
import { RefreshCw } from 'lucide-react';

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  isSubmitting?: boolean;
}

export const INITIAL_CONFIRM_DIALOG_STATE: ConfirmDialogState = {
  isOpen: false,
  title: '',
  description: '',
  confirmLabel: 'Confirmar',
  onConfirm: () => {},
};

interface ConfirmDialogProps {
  state: ConfirmDialogState;
  onChange: React.Dispatch<React.SetStateAction<ConfirmDialogState>>;
  icon: React.ReactNode;
  variant?: 'default' | 'destructive';
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ state, onChange, icon, variant = 'default' }) => {
  if (!state.isOpen) return null;

  const handleConfirm = async () => {
    onChange((prev) => ({ ...prev, isSubmitting: true }));
    try {
      await state.onConfirm();
    } finally {
      onChange((prev) => ({ ...prev, isOpen: false, isSubmitting: false }));
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-sans">
      <div className="bg-white rounded-lg shadow-xl border border-[#d0d5dd] max-w-md w-full p-5 space-y-4 animate-fadeIn">
        <div className={`flex items-center gap-3 ${variant === 'destructive' ? 'text-amber-600' : 'text-[#4a6b94]'}`}>
          {variant === 'default' && <div className="p-2 rounded bg-[#edf3f8]">{icon}</div>}
          {variant === 'destructive' && icon}
          <h3 className="text-base font-bold text-[#101828] font-heading">{state.title}</h3>
        </div>
        <p className="text-xs text-[#475467] leading-relaxed">{state.description}</p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => onChange((prev) => ({ ...prev, isOpen: false }))}
            className="ds-btn-ghost text-xs"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={state.isSubmitting}
            onClick={handleConfirm}
            className={
              variant === 'destructive'
                ? 'px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded transition flex items-center gap-1.5'
                : 'px-3.5 py-1.5 bg-[#344d6c] hover:bg-[#25374d] text-white text-xs font-semibold rounded transition flex items-center gap-1.5 shadow-xs'
            }
          >
            {state.isSubmitting && <RefreshCw className="w-3 h-3 animate-spin" />}
            <span>{state.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
