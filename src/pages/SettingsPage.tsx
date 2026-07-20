import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import type { ThemeId } from '../types'
import { useAppStore } from '../store/useAppStore'
import { canChangeDayEndHour, dayDelta } from '../engine/resolve'
import { downloadExport, MAX_IMPORT_BYTES, parseImport } from '../storage/transfer'
import type { ImportResult } from '../storage/transfer'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import Switch from '../components/Switch'
import { DownloadIcon, UploadIcon, TrashIcon } from '../components/icons'
import { APP_VERSION } from '../version'

const THEMES: { id: ThemeId; label: string; color: string }[] = [
  { id: 'flame', label: 'Пламя', color: '#ff7a1a' },
  { id: 'aurora', label: 'Аврора', color: '#8b5cf6' },
  { id: 'emerald', label: 'Изумруд', color: '#10b981' },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-3.5 text-sm font-bold tracking-wide text-muted uppercase">
        {title}
      </h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  )
}

function Row({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm font-semibold">{label}</div>
        {hint && <div className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

export default function SettingsPage() {
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const importData = useAppStore((s) => s.importData)
  const resetAll = useAppStore((s) => s.resetAll)

  const handleExport = () => {
    const s = useAppStore.getState()
    downloadExport({
      schemaVersion: s.schemaVersion,
      tasks: s.tasks,
      log: s.log,
      resolve: s.resolve,
      rewards: s.rewards,
      settings: s.settings,
    })
  }

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [resetOpen, setResetOpen] = useState(false)

  const {
    mechanics,
    dayEndHour,
    theme,
    effectsEnabled,
    soundEnabled,
    vibrationEnabled,
  } = settings
  const now = new Date()
  const hasUnavailableHours = [0, 1, 2, 3, 4, 5, 6].some(
    (hour) => !canChangeDayEndHour(now, dayEndHour, hour),
  )

  const handleFile = async (file: File) => {
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        setImportResult({ ok: false, error: 'Файл слишком большой (максимум 5 МБ)' })
        return
      }
      const text = await file.text()
      setImportResult(parseImport(text))
    } catch {
      setImportResult({ ok: false, error: 'Не удалось прочитать выбранный файл' })
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">Настройки</h1>

      <Section title="Механика решимости">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-sm font-semibold">Прирост за идеальный день</span>
            <span className="font-display text-accent">+{mechanics.fullDayGain}</span>
          </div>
          <input
            aria-label="Прирост за идеальный день"
            type="range"
            min={1}
            max={20}
            value={mechanics.fullDayGain}
            onChange={(e) =>
              updateSettings({
                mechanics: { ...mechanics, fullDayGain: Number(e.target.value) },
              })
            }
            className="w-full accent-(--c-accent)"
          />
          <p className="mt-1 text-xs text-muted">
            Насколько растёт шкала, если выполнены все задачи дня.
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-sm font-semibold">Штраф за пропущенный день</span>
            <span className="font-display text-red-400">−{mechanics.missPenalty}</span>
          </div>
          <input
            aria-label="Штраф за пропущенный день"
            type="range"
            min={0}
            max={30}
            value={mechanics.missPenalty}
            onChange={(e) =>
              updateSettings({
                mechanics: { ...mechanics, missPenalty: Number(e.target.value) },
              })
            }
            className="w-full accent-(--c-accent)"
          />
          <p className="mt-1 text-xs text-muted">
            Насколько падает шкала, если за день не выполнено ни одной задачи.
          </p>
        </div>

        <details className="rounded-xl border border-line bg-surface-2/60 p-3">
          <summary className="cursor-pointer text-sm font-semibold">
            Расширенная механика
          </summary>
          <div className="mt-4 flex flex-col gap-4">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="partial-threshold" className="text-sm font-semibold">
                  Порог положительного результата
                </label>
                <span className="font-display text-accent">
                  {Math.round(mechanics.partialThreshold * 100)}%
                </span>
              </div>
              <input
                id="partial-threshold"
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={mechanics.partialThreshold}
                onChange={(e) =>
                  updateSettings({
                    mechanics: {
                      ...mechanics,
                      partialThreshold: Number(e.target.value),
                    },
                  })
                }
                className="w-full accent-(--c-accent)"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="partial-gain" className="text-sm font-semibold">
                  Сила частичного прироста
                </label>
                <span className="font-display text-accent">
                  {Math.round(mechanics.partialGainFactor * 100)}%
                </span>
              </div>
              <input
                id="partial-gain"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={mechanics.partialGainFactor}
                onChange={(e) =>
                  updateSettings({
                    mechanics: {
                      ...mechanics,
                      partialGainFactor: Number(e.target.value),
                    },
                  })
                }
                className="w-full accent-(--c-accent)"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="partial-penalty" className="text-sm font-semibold">
                  Сила частичного штрафа
                </label>
                <span className="font-display text-red-400">
                  {Math.round(mechanics.partialPenaltyFactor * 100)}%
                </span>
              </div>
              <input
                id="partial-penalty"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={mechanics.partialPenaltyFactor}
                onChange={(e) =>
                  updateSettings({
                    mechanics: {
                      ...mechanics,
                      partialPenaltyFactor: Number(e.target.value),
                    },
                  })
                }
                className="w-full accent-(--c-accent)"
              />
            </div>
            <p className="rounded-lg bg-bg/60 px-3 py-2 text-xs text-muted">
              Пример: при выполнении 75% задач изменение шкалы составит{' '}
              <b className="text-ink">
                {dayDelta(0.75, mechanics) > 0 ? '+' : ''}
                {dayDelta(0.75, mechanics)}
              </b>
              .
            </p>
          </div>
        </details>

        <Row
          label="Начало нового дня"
          hint={
            hasUnavailableHours
              ? 'Варианты, которые сдвинули бы уже начатый день, временно недоступны. Попробуйте после 06:00.'
              : 'Полезно совам: до этого часа отметки идут в предыдущий день.'
          }
        >
          <select
            aria-label="Начало нового дня"
            value={dayEndHour}
            onChange={(e) => updateSettings({ dayEndHour: Number(e.target.value) })}
            className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm font-semibold outline-none focus:border-accent"
          >
            {[0, 1, 2, 3, 4, 5, 6].map((h) => (
              <option
                key={h}
                value={h}
                disabled={!canChangeDayEndHour(now, dayEndHour, h)}
              >
                {h === 0 ? 'В полночь' : `В ${h}:00`}
              </option>
            ))}
          </select>
        </Row>
      </Section>

      <Section title="Оформление">
        <Row label="Цветовая тема">
          <div className="flex gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => updateSettings({ theme: t.id })}
                aria-label={t.label}
                title={t.label}
                className="h-8 w-8 rounded-full transition-transform active:scale-90"
                style={{
                  background: t.color,
                  boxShadow:
                    theme === t.id
                      ? `0 0 0 3px var(--c-surface), 0 0 0 5px ${t.color}`
                      : 'none',
                }}
              />
            ))}
          </div>
        </Row>
        <Row label="Визуальные эффекты" hint="Пламя, конфетти и блики.">
          <Switch
            checked={effectsEnabled}
            onChange={(v) => updateSettings({ effectsEnabled: v })}
            label="Визуальные эффекты"
          />
        </Row>
        <Row label="Звуки" hint="Короткие звуки при отметках и наградах.">
          <Switch
            checked={soundEnabled}
            onChange={(v) => updateSettings({ soundEnabled: v })}
            label="Звуки"
          />
        </Row>
        <Row label="Вибрация" hint="Тактильный отклик при выполнении задачи.">
          <Switch
            checked={vibrationEnabled}
            onChange={(v) => updateSettings({ vibrationEnabled: v })}
            label="Вибрация"
          />
        </Row>
      </Section>

      <Section title="Данные и синхронизация">
        <p className="-mt-1 text-xs leading-relaxed text-muted">
          Все данные хранятся на этом устройстве. Чтобы перенести их на другое
          устройство, экспортируйте файл и импортируйте его там.
        </p>
        <div className="flex gap-2.5">
          <button
            onClick={handleExport}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-sm font-bold text-bg transition-all hover:brightness-110 active:scale-[0.98]"
          >
            <DownloadIcon width={16} height={16} />
            Экспорт
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-line py-2.5 text-sm font-bold transition-colors hover:bg-surface-2 active:scale-[0.98]"
          >
            <UploadIcon width={16} height={16} />
            Импорт
          </button>
          <input
            aria-label="Выбрать JSON-файл для импорта"
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleFile(file)
            }}
          />
        </div>
        <button
          onClick={() => setResetOpen(true)}
          className="flex items-center justify-center gap-2 rounded-xl border border-red-500/30 py-2.5 text-sm font-bold text-red-400 transition-colors hover:bg-red-500/10 active:scale-[0.98]"
        >
          <TrashIcon width={16} height={16} />
          Сбросить все данные
        </button>
      </Section>

      <p className="pb-2 text-center text-xs text-muted">
        Решимость v{APP_VERSION} · локальное приложение для контроля дисциплины
      </p>

      <Modal
        open={importResult !== null}
        title={importResult?.ok ? 'Импорт данных' : 'Ошибка импорта'}
        onClose={() => setImportResult(null)}
      >
        {importResult?.ok ? (
          <div>
            <p className="mb-3 text-sm text-muted">
              Файл корректен. Текущие данные будут{' '}
              <b className="text-ink">полностью заменены</b>:
            </p>
            <ul className="mb-5 flex flex-col gap-1.5 rounded-xl bg-surface-2 p-3.5 text-sm">
              <li>Активных задач: <b>{importResult.summary.tasksCount}</b></li>
              <li>Дней с отметками: <b>{importResult.summary.daysCount}</b></li>
              <li>Наград: <b>{importResult.summary.rewardsCount}</b></li>
              <li>Шкала решимости: <b>{importResult.summary.resolveValue}%</b></li>
              {importResult.summary.firstDay && (
                <li>
                  История с{' '}
                  <b>
                    {format(parseISO(importResult.summary.firstDay), 'd MMMM yyyy', {
                      locale: ru,
                    })}
                  </b>
                </li>
              )}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setImportResult(null)}
                className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                Отмена
              </button>
              <button
                onClick={() => {
                  importData(importResult.data)
                  setImportResult(null)
                }}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-bg transition-all hover:brightness-110"
              >
                Импортировать
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="mb-5 text-sm text-muted">{importResult?.error}</p>
            <div className="flex justify-end">
              <button
                onClick={() => setImportResult(null)}
                className="rounded-xl border border-line px-4 py-2 text-sm font-semibold transition-colors hover:bg-surface-2"
              >
                Понятно
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={resetOpen}
        title="Сбросить все данные?"
        message="Задачи, история отметок, шкала решимости и награды будут удалены безвозвратно. Перед сбросом рекомендуем сделать экспорт."
        confirmLabel="Сбросить"
        danger
        onConfirm={resetAll}
        onClose={() => setResetOpen(false)}
      />
    </div>
  )
}
