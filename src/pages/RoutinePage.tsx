import { useState } from 'react'
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react'
import type { Task } from '../types'
import { WEEKDAYS } from '../types'
import { useAppStore } from '../store/useAppStore'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import TaskForm from '../components/TaskForm'
import {
  ArchiveIcon,
  GripIcon,
  PencilIcon,
  PlusIcon,
  RepeatIcon,
  TrashIcon,
} from '../components/icons'

function scheduleLabel(task: Task): string {
  if (task.schedule.type === 'daily') return 'Каждый день'
  const days = task.schedule.days
  if (days.length === 7) return 'Каждый день'
  return WEEKDAYS.filter((w) => days.includes(w.day))
    .map((w) => w.short)
    .join(', ')
}

function TaskRow({
  task,
  onEdit,
  onArchive,
  onDelete,
}: {
  task: Task
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
}) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={task}
      dragListener={false}
      dragControls={controls}
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -30 }}
      className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-3"
    >
      <button
        onPointerDown={(e) => controls.start(e)}
        aria-label="Перетащить"
        className="cursor-grab touch-none text-muted/60 hover:text-muted active:cursor-grabbing"
      >
        <GripIcon width={18} height={18} />
      </button>
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
        style={{ background: `${task.color}26` }}
      >
        {task.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{task.title}</div>
        <div className="text-xs text-muted">{scheduleLabel(task)}</div>
      </div>
      <div className="flex gap-0.5">
        <button
          onClick={onEdit}
          aria-label="Редактировать"
          className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <PencilIcon width={16} height={16} />
        </button>
        <button
          onClick={onArchive}
          aria-label="В архив"
          className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <ArchiveIcon width={16} height={16} />
        </button>
        <button
          onClick={onDelete}
          aria-label="Удалить"
          className="rounded-lg p-2 text-muted transition-colors hover:bg-red-500/15 hover:text-red-400"
        >
          <TrashIcon width={16} height={16} />
        </button>
      </div>
    </Reorder.Item>
  )
}

export default function RoutinePage() {
  const tasks = useAppStore((s) => s.tasks)
  const addTask = useAppStore((s) => s.addTask)
  const updateTask = useAppStore((s) => s.updateTask)
  const archiveTask = useAppStore((s) => s.archiveTask)
  const restoreTask = useAppStore((s) => s.restoreTask)
  const deleteTask = useAppStore((s) => s.deleteTask)
  const reorderTasks = useAppStore((s) => s.reorderTasks)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)
  const [showArchive, setShowArchive] = useState(false)

  const active = tasks
    .filter((t) => !t.archivedDay)
    .sort((a, b) => a.order - b.order)
  const archived = tasks.filter((t) => t.archivedDay)

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h1 className="font-display text-2xl">Рутина</h1>
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
          aria-label="Добавить задачу"
          className="flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-bg transition-all hover:brightness-110"
        >
          <PlusIcon width={16} height={16} />
          Задача
        </motion.button>
      </div>

      {active.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface/40 p-8 text-center">
          <RepeatIcon width={36} height={36} className="mx-auto text-muted/50" />
          <h2 className="font-display mt-3 text-lg">Рутина пока пуста</h2>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">
            Добавьте первую задачу: ежедневную или привязанную к дням недели.
          </p>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={active}
          onReorder={(next) => reorderTasks(next.map((t) => t.id))}
          className="flex flex-col gap-2.5"
        >
          <AnimatePresence>
            {active.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onEdit={() => {
                  setEditing(task)
                  setFormOpen(true)
                }}
                onArchive={() => archiveTask(task.id)}
                onDelete={() => setDeleting(task)}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>
      )}

      {archived.length > 0 && (
        <div className="mt-6">
          <button
            onClick={() => setShowArchive((v) => !v)}
            className="text-sm font-semibold text-muted transition-colors hover:text-ink"
          >
            Архив ({archived.length}) {showArchive ? '▾' : '▸'}
          </button>
          <AnimatePresence>
            {showArchive && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2.5 flex flex-col gap-2 overflow-hidden"
              >
                {archived.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2.5 rounded-2xl border border-line/50 bg-surface/50 p-3 opacity-75"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl text-base grayscale">
                      {task.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-muted">
                        {task.title}
                      </div>
                    </div>
                    <button
                      onClick={() => restoreTask(task.id)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-accent transition-colors hover:bg-accent/10"
                    >
                      Вернуть
                    </button>
                    <button
                      onClick={() => setDeleting(task)}
                      aria-label="Удалить"
                      className="rounded-lg p-2 text-muted transition-colors hover:bg-red-500/15 hover:text-red-400"
                    >
                      <TrashIcon width={16} height={16} />
                    </button>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Изменить задачу' : 'Новая задача'}
        onClose={() => setFormOpen(false)}
      >
        <TaskForm
          key={editing?.id ?? 'new'}
          initial={editing ?? undefined}
          submitLabel={editing ? 'Сохранить' : 'Добавить в рутину'}
          onSubmit={(input) => {
            if (editing) updateTask(editing.id, input)
            else addTask(input)
            setFormOpen(false)
          }}
        />
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Удалить задачу?"
        message={`«${deleting?.title}» будет удалена вместе со всей историей отметок. Это действие нельзя отменить. Если хотите сохранить историю — используйте архив.`}
        confirmLabel="Удалить"
        danger
        onConfirm={() => deleting && deleteTask(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}
