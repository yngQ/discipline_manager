// Разовый скрипт проверки движка шкалы решимости (node scripts/engine-check.ts)
import {
  canChangeDayEndHour,
  completionRatio,
  dayDelta,
  perfectDayStreak,
  processRollover,
  thresholdStreak,
  getDayKey,
} from '../src/engine/resolve.ts'
import { parseImport } from '../src/storage/transfer.ts'
import type { Task } from '../src/types/index.ts'

const mech = {
  fullDayGain: 8,
  missPenalty: 15,
  partialThreshold: 0.5,
  partialGainFactor: 0.5,
  partialPenaltyFactor: 0.5,
}
const tasks: Task[] = [
  {
    id: 'a',
    title: 'daily',
    emoji: 'x',
    color: '#fff',
    schedule: { type: 'daily' },
    order: 0,
    createdDay: '2026-07-10',
    archivedDay: null,
    activeRanges: [{ from: '2026-07-10', to: null }],
  },
  {
    id: 'b',
    title: 'sunday-only',
    emoji: 'x',
    color: '#fff',
    schedule: { type: 'weekly', days: [7] },
    order: 1,
    createdDay: '2026-07-10',
    archivedDay: null,
    activeRanges: [{ from: '2026-07-10', to: null }],
  },
]
// 2026-07-12 — воскресенье (обе задачи), 13 — понедельник (только daily)
const log = {
  '2026-07-12': { a: true, b: true },
  '2026-07-13': { a: true },
  '2026-07-14': {},
}

let failures = 0
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`)
}

check('вс: обе задачи запланированы, выполнены', completionRatio(tasks, log, '2026-07-12'), 1)
check('пн: только daily, выполнена', completionRatio(tasks, log, '2026-07-13'), 1)
check('вт: полный пропуск', completionRatio(tasks, log, '2026-07-14'), 0)
check('дельта 100%', dayDelta(1, mech), 8)
check('дельта 0%', dayDelta(0, mech), -15)
check('дельта 50%', dayDelta(0.5, mech), 2)
check('дельта 75%', dayDelta(0.75, mech), 3)
check('дельта 25%', dayDelta(0.25, mech), -6)
check('дельта день без задач', dayDelta(null, mech), 0)
check(
  'настраиваемый частичный прирост',
  dayDelta(0.75, { ...mech, partialGainFactor: 0.8 }),
  5,
)
check(
  'настраиваемый частичный штраф',
  dayDelta(0.25, { ...mech, partialPenaltyFactor: 0.3 }),
  -3,
)
check(
  'настраиваемый порог переводит результат в штраф',
  dayDelta(0.6, { ...mech, partialThreshold: 0.7 }),
  -3,
)

const r0 = processRollover(
  { baseValue: 50, history: {}, lastProcessedDate: '2026-07-11' },
  tasks,
  log,
  mech,
  '2026-07-15',
)
// 12: +8 → 58, 13: +8 → 66, 14: −15 → 51
check('rollover история', r0.history, { '2026-07-12': 58, '2026-07-13': 66, '2026-07-14': 51 })
check('rollover base', r0.baseValue, 51)
check('rollover lastProcessed', r0.lastProcessedDate, '2026-07-14')
check('rollover идемпотентен', processRollover(r0, tasks, log, mech, '2026-07-15') === r0, true)

// streak порога 55: сегодня live=60 (1), вчера 51 < 55 → серия 1
check('thresholdStreak порог 55', thresholdStreak(r0, 60, '2026-07-15', 55), 1)
// порог 50: сегодня 60, 14→51, 13→66, 12→58, 11 — нет истории → 4
check('thresholdStreak порог 50', thresholdStreak(r0, 60, '2026-07-15', 50), 4)

// perfect streak на конец 13-го: 13 и 12 идеальные → 2
check('perfectDayStreak на 13-е', perfectDayStreak(tasks, log, '2026-07-13'), 2)
// на 15-е: сегодня (15) пусто — не прерывает, 14 — пропуск → 0
check('perfectDayStreak на 15-е', perfectDayStreak(tasks, log, '2026-07-15'), 0)

// логический день: 02:30 при dayEndHour=3 — ещё вчера
check('dayKey до конца дня', getDayKey(new Date('2026-07-15T02:30:00'), 3), '2026-07-14')
check('dayKey после конца дня', getDayKey(new Date('2026-07-15T03:30:00'), 3), '2026-07-15')
check(
  'смена часа блокируется при сдвиге логического дня назад',
  canChangeDayEndHour(new Date('2026-07-15T02:30:00'), 0, 3),
  false,
)
check(
  'смена часа блокируется при сдвиге логического дня вперёд',
  canChangeDayEndHour(new Date('2026-07-15T02:30:00'), 3, 0),
  false,
)
check(
  'смена часа разрешена без сдвига логического дня',
  canChangeDayEndHour(new Date('2026-07-15T07:00:00'), 0, 6),
  true,
)

const archivedToday: Task = {
  ...tasks[0],
  id: 'archived',
  archivedDay: '2026-07-15',
  activeRanges: [{ from: '2026-07-10', to: '2026-07-15' }],
}
check(
  'архивированная сегодня задача остаётся в расчёте дня',
  completionRatio([archivedToday], { '2026-07-15': { archived: true } }, '2026-07-15'),
  1,
)
check(
  'архивированная задача исключена со следующего дня',
  completionRatio([archivedToday], {}, '2026-07-16'),
  null,
)
const restoredTask: Task = {
  ...archivedToday,
  archivedDay: null,
  activeRanges: [
    { from: '2026-07-10', to: '2026-07-15' },
    { from: '2026-07-20', to: null },
  ],
}
check(
  'восстановление сохраняет старый активный период',
  completionRatio([restoredTask], { '2026-07-14': { archived: true } }, '2026-07-14'),
  1,
)
check(
  'архивный промежуток не попадает в расписание',
  completionRatio([restoredTask], {}, '2026-07-17'),
  null,
)

const validBackup = {
  app: 'resolve',
  schemaVersion: 1,
  tasks: [
    {
      id: 'task-1',
      title: 'Задача',
      emoji: '✅',
      color: '#ff7a1a',
      schedule: { type: 'weekly', days: [1, 3, 5] },
      order: 0,
      createdDay: '2026-07-10',
      archivedDay: null,
    },
  ],
  log: { '2026-07-10': { 'task-1': true } },
  resolve: {
    baseValue: 58,
    history: { '2026-07-10': 58 },
    lastProcessedDate: '2026-07-10',
  },
  rewards: [],
  settings: {
    mechanics: { fullDayGain: 8, missPenalty: 15 },
    dayEndHour: 0,
    theme: 'flame',
    effectsEnabled: true,
    soundEnabled: true,
  },
  exportedAt: new Date().toISOString(),
}
check('валидный импорт принимается', parseImport(JSON.stringify(validBackup)).ok, true)
const migratedImport = parseImport(JSON.stringify(validBackup))
check(
  'backup v1 получает новые настройки',
  migratedImport.ok
    ? {
        schemaVersion: migratedImport.data.schemaVersion,
        vibrationEnabled: migratedImport.data.settings.vibrationEnabled,
        partialThreshold: migratedImport.data.settings.mechanics.partialThreshold,
      }
    : null,
  { schemaVersion: 2, vibrationEnabled: true, partialThreshold: 0.5 },
)
check(
  'импорт с некорректной датой отклоняется',
  parseImport(
    JSON.stringify({
      ...validBackup,
      resolve: { ...validBackup.resolve, lastProcessedDate: 'not-a-date' },
    }),
  ).ok,
  false,
)
check(
  'импорт weekly без days отклоняется',
  parseImport(
    JSON.stringify({
      ...validBackup,
      tasks: [
        {
          ...validBackup.tasks[0],
          schedule: { type: 'weekly' },
        },
      ],
    }),
  ).ok,
  false,
)
check(
  'импорт истории с неизвестной задачей отклоняется',
  parseImport(
    JSON.stringify({
      ...validBackup,
      log: { '2026-07-10': { unknown: true } },
    }),
  ).ok,
  false,
)
check(
  'импорт с несогласованной базой и историей отклоняется',
  parseImport(
    JSON.stringify({
      ...validBackup,
      resolve: { ...validBackup.resolve, baseValue: 99 },
    }),
  ).ok,
  false,
)
check(
  'импорт с архивацией до создания отклоняется',
  parseImport(
    JSON.stringify({
      ...validBackup,
      tasks: [
        {
          ...validBackup.tasks[0],
          archivedDay: '2026-07-01',
        },
      ],
    }),
  ).ok,
  false,
)
const recoveredRollover = processRollover(
  { baseValue: 50, history: {}, lastProcessedDate: 'not-a-date' },
  tasks,
  { '2026-07-14': { a: true } },
  mech,
  '2026-07-15',
)
check(
  'rollover восстанавливает дату после повреждения',
  recoveredRollover.lastProcessedDate,
  '2026-07-14',
)
check(
  'rollover применяет итог вчерашнего дня после повреждения',
  recoveredRollover.history['2026-07-14'],
  58,
)
check(
  'rollover применяет вчерашний день после будущей даты',
  processRollover(
    { baseValue: 50, history: {}, lastProcessedDate: '2099-01-01' },
    tasks,
    { '2026-07-14': { a: true } },
    mech,
    '2026-07-15',
  ).history['2026-07-14'],
  58,
)

console.log(failures === 0 ? '\nВСЕ ПРОВЕРКИ ПРОЙДЕНЫ' : `\nОШИБОК: ${failures}`)
if (failures !== 0) {
  throw new Error(`engine-check: ${failures} failed`)
}
