import { useState } from 'react'
import { motion } from 'motion/react'
import type { Task, Weekday } from '../types'
import { TASK_COLORS, TASK_EMOJIS, WEEKDAYS } from '../types'
import type { TaskInput } from '../store/useAppStore'

interface TaskFormProps {
  initial?: Task
  submitLabel: string
  onSubmit: (input: TaskInput) => void
}

export default function TaskForm({ initial, submitLabel, onSubmit }: TaskFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [emoji, setEmoji] = useState(initial?.emoji ?? TASK_EMOJIS[0])
  const [color, setColor] = useState(initial?.color ?? TASK_COLORS[0])
  const [daily, setDaily] = useState(initial ? initial.schedule.type === 'daily' : true)
  const [days, setDays] = useState<Weekday[]>(
    initial?.schedule.type === 'weekly' ? initial.schedule.days : [],
  )

  const toggleDay = (d: Weekday) =>
    setDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort(),
    )

  const valid = title.trim().length > 0 && (daily || days.length > 0)

  const handleSubmit = () => {
    if (!valid) return
    onSubmit({
      title: title.trim(),
      emoji,
      color,
      schedule: daily ? { type: 'daily' } : { type: 'weekly', days },
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <label
          htmlFor="task-title"
          className="mb-1.5 block text-xs font-bold tracking-wide text-muted uppercase"
        >
          Название
        </label>
        <input
          id="task-title"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          placeholder="Например: утренняя зарядка"
          className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-sm font-medium outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 block text-xs font-bold tracking-wide text-muted uppercase">
          Иконка
        </legend>
        <div className="grid grid-cols-8 gap-1">
          {TASK_EMOJIS.map((e) => (
            <motion.button
              type="button"
              key={e}
              whileTap={{ scale: 0.8 }}
              onClick={() => setEmoji(e)}
              aria-label={`Иконка ${e}`}
              aria-pressed={emoji === e}
              className={`flex aspect-square items-center justify-center rounded-lg text-lg transition-colors ${
                emoji === e
                  ? 'border border-accent/60 bg-accent/20'
                  : 'hover:bg-surface-2'
              }`}
            >
              {e}
            </motion.button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 block text-xs font-bold tracking-wide text-muted uppercase">
          Цвет
        </legend>
        <div className="flex gap-2">
          {TASK_COLORS.map((c) => (
            <motion.button
              type="button"
              key={c}
              whileTap={{ scale: 0.8 }}
              onClick={() => setColor(c)}
              aria-label={`Цвет ${c}`}
              aria-pressed={color === c}
              className="h-8 w-8 rounded-full transition-transform"
              style={{
                background: c,
                boxShadow: color === c ? `0 0 0 3px var(--c-surface), 0 0 0 5px ${c}` : 'none',
              }}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 block text-xs font-bold tracking-wide text-muted uppercase">
          Расписание
        </legend>
        <div
          role="radiogroup"
          aria-label="Тип расписания"
          className="mb-2.5 flex gap-1.5 rounded-xl border border-line bg-surface-2 p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={daily}
            onClick={() => setDaily(true)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
              daily ? 'bg-accent text-bg' : 'text-muted hover:text-ink'
            }`}
          >
            Каждый день
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!daily}
            onClick={() => setDaily(false)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
              !daily ? 'bg-accent text-bg' : 'text-muted hover:text-ink'
            }`}
          >
            По дням недели
          </button>
        </div>
        {!daily && (
          <motion.div
            role="group"
            aria-label="Дни недели"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="flex gap-1.5 overflow-hidden"
          >
            {WEEKDAYS.map(({ day, short }) => (
              <motion.button
                type="button"
                key={day}
                whileTap={{ scale: 0.85 }}
                onClick={() => toggleDay(day)}
                aria-pressed={days.includes(day)}
                aria-label={WEEKDAYS.find((weekday) => weekday.day === day)?.full}
                className={`flex-1 rounded-lg border py-2 text-xs font-bold transition-colors ${
                  days.includes(day)
                    ? 'border-accent/60 bg-accent/20 text-ink'
                    : 'border-line text-muted hover:text-ink'
                }`}
              >
                {short}
              </motion.button>
            ))}
          </motion.div>
        )}
      </fieldset>

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!valid}
        className="mt-1 rounded-xl bg-accent py-3 text-sm font-bold text-bg transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40"
      >
        {submitLabel}
      </button>
    </div>
  )
}
