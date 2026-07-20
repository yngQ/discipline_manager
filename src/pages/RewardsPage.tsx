import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Reward } from '../types'
import { useAppStore, useLiveResolve, todayKeyOf } from '../store/useAppStore'
import type { RewardInput } from '../store/useAppStore'
import { thresholdStreak } from '../engine/resolve'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import ConfettiBurst from '../components/ConfettiBurst'
import { playReward } from '../lib/sound'
import { PencilIcon, PlusIcon, TrashIcon, TrophyIcon } from '../components/icons'

function RewardForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Reward
  submitLabel: string
  onSubmit: (input: RewardInput) => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [threshold, setThreshold] = useState(initial?.condition.threshold ?? 80)
  const [days, setDays] = useState(initial?.condition.days ?? 3)

  const valid = title.trim().length > 0 && days >= 1

  return (
    <div className="flex flex-col gap-5">
      <div>
        <label
          htmlFor="reward-title"
          className="mb-1.5 block text-xs font-bold tracking-wide text-muted uppercase"
        >
          Награда
        </label>
        <input
          id="reward-title"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Например: поход в кино"
          className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-sm font-medium outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
        />
      </div>

      <div>
        <label
          htmlFor="reward-description"
          className="mb-1.5 block text-xs font-bold tracking-wide text-muted uppercase"
        >
          Описание (необязательно)
        </label>
        <textarea
          id="reward-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          placeholder="Чем себя порадуете"
          className="w-full resize-none rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-sm font-medium outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label
            htmlFor="reward-threshold"
            className="text-xs font-bold tracking-wide text-muted uppercase"
          >
            Порог решимости
          </label>
          <span className="font-display text-accent">{threshold}%</span>
        </div>
        <input
          id="reward-threshold"
          type="range"
          min={50}
          max={100}
          step={5}
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
          className="w-full accent-(--c-accent)"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label
            htmlFor="reward-days"
            className="text-xs font-bold tracking-wide text-muted uppercase"
          >
            Дней подряд
          </label>
          <span className="font-display text-accent">{days}</span>
        </div>
        <input
          id="reward-days"
          type="range"
          min={1}
          max={30}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="w-full accent-(--c-accent)"
        />
      </div>

      <p className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
        Награда откроется, когда шкала решимости продержится на уровне{' '}
        <b className="text-ink">{threshold}% и выше</b> в течение{' '}
        <b className="text-ink">{days} дн.</b> подряд.
      </p>

      <button
        type="button"
        onClick={() =>
          valid &&
          onSubmit({
            title: title.trim(),
            description: description.trim(),
            condition: { threshold, days },
          })
        }
        disabled={!valid}
        className="rounded-xl bg-accent py-3 text-sm font-bold text-bg transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40"
      >
        {submitLabel}
      </button>
    </div>
  )
}

function RewardCard({
  reward,
  streak,
  onEdit,
  onDelete,
  onClaim,
}: {
  reward: Reward
  streak: number
  onEdit: () => void
  onDelete: () => void
  onClaim: () => void
}) {
  const { threshold, days } = reward.condition
  const progress = Math.min(1, streak / days)
  const earned = reward.status === 'earned'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className={`relative rounded-2xl border p-4 ${
        earned
          ? 'border-accent/60 bg-accent/10 bar-glow'
          : 'border-line bg-surface'
      }`}
    >
      <div className="flex items-start gap-3">
        <motion.span
          animate={earned ? { rotate: [0, -8, 8, 0], scale: [1, 1.1, 1] } : {}}
          transition={earned ? { repeat: Infinity, duration: 1.8 } : undefined}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${
            earned ? 'bg-accent/25' : 'bg-surface-2'
          }`}
        >
          🎁
        </motion.span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{reward.title}</div>
          {reward.description && (
            <div className="mt-0.5 text-xs text-muted">{reward.description}</div>
          )}
          <div className="mt-1 text-xs text-muted">
            Решимость ≥ {threshold}% · {days} дн. подряд
          </div>
        </div>
        <div className="flex shrink-0 gap-0.5">
          {reward.status === 'active' && (
            <button
              onClick={onEdit}
              aria-label="Редактировать"
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <PencilIcon width={15} height={15} />
            </button>
          )}
          <button
            onClick={onDelete}
            aria-label="Удалить"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-red-500/15 hover:text-red-400"
          >
            <TrashIcon width={15} height={15} />
          </button>
        </div>
      </div>

      {earned ? (
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={onClaim}
          className="mt-3.5 w-full rounded-xl bg-accent py-2.5 text-sm font-bold text-bg transition-all hover:brightness-110"
        >
          Забрать награду 🏆
        </motion.button>
      ) : (
        <div className="mt-3.5">
          <div className="mb-1 flex justify-between text-xs font-semibold text-muted">
            <span>
              {streak} из {days} дн.
            </span>
            <span>{Math.round(progress * 100)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <motion.div
              className="h-full rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, var(--c-accent), var(--c-accent-2))',
              }}
              initial={false}
              animate={{ width: `${progress * 100}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            />
          </div>
        </div>
      )}
    </motion.div>
  )
}

export default function RewardsPage() {
  const rewards = useAppStore((s) => s.rewards)
  const resolve = useAppStore((s) => s.resolve)
  const settings = useAppStore((s) => s.settings)
  const addReward = useAppStore((s) => s.addReward)
  const updateReward = useAppStore((s) => s.updateReward)
  const deleteReward = useAppStore((s) => s.deleteReward)
  const claimReward = useAppStore((s) => s.claimReward)
  const live = useLiveResolve()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Reward | null>(null)
  const [deleting, setDeleting] = useState<Reward | null>(null)
  const [claimBurst, setClaimBurst] = useState(0)

  const todayKey = todayKeyOf(settings)
  const activeOrEarned = rewards.filter((r) => r.status !== 'claimed')
  const claimed = rewards.filter((r) => r.status === 'claimed')

  const handleClaim = (id: string) => {
    claimReward(id)
    setClaimBurst(Date.now())
    if (settings.soundEnabled) playReward()
  }

  return (
    <div className="relative">
      {settings.effectsEnabled && claimBurst > 0 && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <ConfettiBurst key={claimBurst} count={48} />
        </div>
      )}

      <div className="mb-5 flex items-center justify-between">
        <h1 className="font-display text-2xl">Награды</h1>
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
          className="flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-bg transition-all hover:brightness-110"
        >
          <PlusIcon width={16} height={16} />
          Награда
        </motion.button>
      </div>

      {activeOrEarned.length === 0 && claimed.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface/40 p-8 text-center">
          <TrophyIcon width={36} height={36} className="mx-auto text-muted/50" />
          <h2 className="font-display mt-3 text-lg">Наград пока нет</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Придумайте, чем наградить себя за дисциплину: например, «поход в кино,
            если решимость держится на 80% неделю». Награды необязательны — можно
            обойтись и без них.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <AnimatePresence>
            {activeOrEarned.map((reward) => (
              <RewardCard
                key={reward.id}
                reward={reward}
                streak={thresholdStreak(
                  resolve,
                  live,
                  todayKey,
                  reward.condition.threshold,
                )}
                onEdit={() => {
                  setEditing(reward)
                  setFormOpen(true)
                }}
                onDelete={() => setDeleting(reward)}
                onClaim={() => handleClaim(reward.id)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {claimed.length > 0 && (
        <div className="mt-7">
          <h2 className="mb-2.5 text-sm font-bold tracking-wide text-muted uppercase">
            Получено
          </h2>
          <div className="flex flex-col gap-2">
            {claimed.map((r) => (
              <div
                key={r.id}
                className="flex items-center gap-3 rounded-2xl border border-line/50 bg-surface/50 px-4 py-3 opacity-75"
              >
                <span className="text-lg">🏆</span>
                <span className="flex-1 truncate text-sm font-semibold text-muted line-through">
                  {r.title}
                </span>
                <button
                  onClick={() => setDeleting(r)}
                  aria-label="Удалить"
                  className="rounded-lg p-1.5 text-muted transition-colors hover:bg-red-500/15 hover:text-red-400"
                >
                  <TrashIcon width={15} height={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Изменить награду' : 'Новая награда'}
        onClose={() => setFormOpen(false)}
      >
        <RewardForm
          key={editing?.id ?? 'new'}
          initial={editing ?? undefined}
          submitLabel={editing ? 'Сохранить' : 'Создать награду'}
          onSubmit={(input) => {
            if (editing) updateReward(editing.id, input)
            else addReward(input)
            setFormOpen(false)
          }}
        />
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Удалить награду?"
        message={`«${deleting?.title}» будет удалена. Это действие нельзя отменить.`}
        confirmLabel="Удалить"
        danger
        onConfirm={() => deleting && deleteReward(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}
