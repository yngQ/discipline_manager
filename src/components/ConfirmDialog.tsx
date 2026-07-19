import Modal from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Подтвердить',
  danger = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="mb-5 text-sm leading-relaxed text-muted">{message}</p>
      <div className="flex justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          Отмена
        </button>
        <button
          onClick={() => {
            onConfirm()
            onClose()
          }}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition-transform active:scale-95 ${
            danger
              ? 'bg-red-500/90 text-white hover:bg-red-500'
              : 'bg-accent text-bg hover:brightness-110'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
