'use client';

import Modal from './Modal';
import { componentCopy } from '../lib/app-copy';

type ConfirmationTone = 'danger' | 'primary' | 'success' | 'info' | 'warning';

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: ConfirmationTone;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const confirmToneClassNames: Record<ConfirmationTone, string> = {
  danger: 'bg-danger text-white hover:bg-danger/90',
  primary:
    'bg-gradient-to-r from-brand-start to-brand-end text-white hover:from-brand-start-hover hover:to-brand-end-hover',
  success: 'bg-approval text-white hover:bg-approval/90',
  info: 'bg-info text-white hover:bg-info/90',
  warning: 'bg-warning text-background hover:bg-warning/90',
};

const ConfirmationModal = ({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel,
  confirmTone = 'primary',
  loading = false,
  onClose,
  onConfirm,
}: ConfirmationModalProps) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? () => undefined : onClose}
      title={title}
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-full border border-line/30 px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-surface-secondary/65 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel ?? componentCopy.confirmationModal.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${confirmToneClassNames[confirmTone]}`}
          >
            {loading ? componentCopy.button.loading : confirmLabel ?? componentCopy.confirmationModal.confirm}
          </button>
        </div>
      }
    >
      <p className="text-sm leading-6 text-muted">{description}</p>
    </Modal>
  );
};

export default ConfirmationModal;