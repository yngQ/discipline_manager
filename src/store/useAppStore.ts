import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type {
  AppData,
  Reward,
  RewardCondition,
  Settings,
  Task,
  TaskSchedule,
} from '../types'
import { SCHEMA_VERSION } from '../types'
import { STORAGE_KEY, zustandStorage } from '../storage/adapter'
import { createDefaultData } from '../storage/defaults'
import { migratePersistedState } from '../storage/persistence'
import {
  canChangeDayEndHour,
  getDayKey,
  liveResolveValue,
  processRollover,
  thresholdStreak,
} from '../engine/resolve'

export interface TaskInput {
  title: string
  emoji: string
  color: string
  schedule: TaskSchedule
}

export interface RewardInput {
  title: string
  description: string
  condition: RewardCondition
}

interface AppState extends AppData {
  /** UI: свёрнута ли шкала решимости */
  barCollapsed: boolean

  toggleBarCollapsed: () => void

  addTask: (input: TaskInput) => void
  updateTask: (id: string, input: TaskInput) => void
  archiveTask: (id: string) => void
  restoreTask: (id: string) => void
  deleteTask: (id: string) => void
  reorderTasks: (orderedIds: string[]) => void

  toggleTaskDone: (taskId: string) => void

  addReward: (input: RewardInput) => void
  updateReward: (id: string, input: RewardInput) => void
  deleteReward: (id: string) => void
  claimReward: (id: string) => void

  updateSettings: (patch: Partial<Settings>) => void

  /** Закрыть прошедшие дни и пересчитать шкалу/награды */
  runRollover: () => void
  importData: (data: AppData) => void
  resetAll: () => void
}

export function todayKeyOf(settings: Settings): string {
  return getDayKey(new Date(), settings.dayEndHour)
}

/** Проверка условий наград по «живому» значению шкалы */
function refreshRewards(state: AppData, todayKey: string): Reward[] {
  const live = liveResolveValue(
    state.resolve,
    state.tasks,
    state.log,
    state.settings.mechanics,
    todayKey,
  )
  let changed = false
  const rewards = state.rewards.map((r) => {
    if (r.status !== 'active') return r
    const streak = thresholdStreak(state.resolve, live, todayKey, r.condition.threshold)
    if (streak >= r.condition.days) {
      changed = true
      return { ...r, status: 'earned' as const, earnedAt: new Date().toISOString() }
    }
    return r
  })
  return changed ? rewards : state.rewards
}

function withRefreshedRewards(
  state: AppState,
  patch: Partial<AppData>,
): Partial<AppState> {
  const next = { ...state, ...patch } as AppData
  return {
    ...patch,
    rewards: refreshRewards(next, todayKeyOf(next.settings)),
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...createDefaultData(),
      barCollapsed: false,

      toggleBarCollapsed: () => set((s) => ({ barCollapsed: !s.barCollapsed })),

      addTask: (input) =>
        set((s) => {
          const createdDay = todayKeyOf(s.settings)
          const task: Task = {
            id: crypto.randomUUID(),
            ...input,
            order: Math.max(0, ...s.tasks.map((t) => t.order + 1)),
            createdDay,
            archivedDay: null,
            activeRanges: [{ from: createdDay, to: null }],
          }
          return withRefreshedRewards(s, { tasks: [...s.tasks, task] })
        }),

      updateTask: (id, input) =>
        set((s) =>
          withRefreshedRewards(s, {
            tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...input } : t)),
          }),
        ),

      archiveTask: (id) =>
        set((s) => {
          const day = todayKeyOf(s.settings)
          return withRefreshedRewards(s, {
            tasks: s.tasks.map((t) =>
              t.id === id
                ? {
                    ...t,
                    archivedDay: day,
                    activeRanges: t.activeRanges.map((range, index) =>
                      index === t.activeRanges.length - 1 && range.to === null
                        ? { ...range, to: day }
                        : range,
                    ),
                  }
                : t,
            ),
          })
        }),

      restoreTask: (id) =>
        set((s) => {
          const day = todayKeyOf(s.settings)
          return withRefreshedRewards(s, {
            tasks: s.tasks.map((t) =>
              t.id === id
                ? {
                    ...t,
                    archivedDay: null,
                    activeRanges: [...t.activeRanges, { from: day, to: null }],
                  }
                : t,
            ),
          })
        }),

      deleteTask: (id) =>
        set((s) => {
          const log = { ...s.log }
          for (const day of Object.keys(log)) {
            if (log[day][id] !== undefined) {
              const { [id]: _removed, ...rest } = log[day]
              log[day] = rest
            }
          }
          return withRefreshedRewards(s, {
            tasks: s.tasks.filter((t) => t.id !== id),
            log,
          })
        }),

      reorderTasks: (orderedIds) =>
        set((s) => ({
          tasks: s.tasks.map((t) => {
            const idx = orderedIds.indexOf(t.id)
            return idx === -1 ? t : { ...t, order: idx }
          }),
        })),

      toggleTaskDone: (taskId) =>
        set((s) => {
          const day = todayKeyOf(s.settings)
          const dayLog = { ...(s.log[day] ?? {}) }
          dayLog[taskId] = !dayLog[taskId]
          const next = { ...s, log: { ...s.log, [day]: dayLog } }
          return { log: next.log, rewards: refreshRewards(next, day) }
        }),

      addReward: (input) =>
        set((s) => {
          const reward: Reward = {
            id: crypto.randomUUID(),
            ...input,
            status: 'active',
            earnedAt: null,
            claimedAt: null,
            createdAt: new Date().toISOString(),
          }
          const next = { ...s, rewards: [...s.rewards, reward] }
          return { rewards: refreshRewards(next, todayKeyOf(s.settings)) }
        }),

      updateReward: (id, input) =>
        set((s) => {
          const existing = s.rewards.find((r) => r.id === id)
          if (!existing || existing.status !== 'active') return {}
          const rewards = s.rewards.map((r) => (r.id === id ? { ...r, ...input } : r))
          return { rewards: refreshRewards({ ...s, rewards }, todayKeyOf(s.settings)) }
        }),

      deleteReward: (id) =>
        set((s) => ({ rewards: s.rewards.filter((r) => r.id !== id) })),

      claimReward: (id) =>
        set((s) => ({
          rewards: s.rewards.map((r) =>
            r.id === id && r.status === 'earned'
              ? { ...r, status: 'claimed' as const, claimedAt: new Date().toISOString() }
              : r,
          ),
        })),

      updateSettings: (patch) =>
        set((s) => {
          if (
            patch.dayEndHour !== undefined &&
            !canChangeDayEndHour(new Date(), s.settings.dayEndHour, patch.dayEndHour)
          ) {
            return {}
          }

          const settings = { ...s.settings, ...patch }
          const day = todayKeyOf(settings)
          const resolve = processRollover(
            s.resolve,
            s.tasks,
            s.log,
            settings.mechanics,
            day,
          )
          const next: AppData = { ...s, settings, resolve }
          return {
            settings,
            resolve,
            rewards: refreshRewards(next, day),
          }
        }),

      runRollover: () => {
        const s = get()
        const day = todayKeyOf(s.settings)
        const resolve = processRollover(
          s.resolve,
          s.tasks,
          s.log,
          s.settings.mechanics,
          day,
        )
        if (resolve !== s.resolve) {
          const next = { ...s, resolve }
          set({ resolve, rewards: refreshRewards(next, day) })
        } else {
          set({ rewards: refreshRewards(s, day) })
        }
      },

      importData: (data) => {
        const day = getDayKey(new Date(), data.settings.dayEndHour)
        const resolve = processRollover(
          data.resolve,
          data.tasks,
          data.log,
          data.settings.mechanics,
          day,
        )
        const next: AppData = { ...data, resolve }
        set({
          schemaVersion: SCHEMA_VERSION,
          tasks: data.tasks,
          log: data.log,
          resolve,
          rewards: refreshRewards(next, day),
          settings: data.settings,
        })
      },

      resetAll: () => set({ ...createDefaultData(), barCollapsed: false }),
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => zustandStorage),
      migrate: (persisted) => migratePersistedState(persisted),
      onRehydrateStorage: () => (state) => {
        state?.runRollover()
      },
      partialize: (s) => ({
        schemaVersion: s.schemaVersion,
        tasks: s.tasks,
        log: s.log,
        resolve: s.resolve,
        rewards: s.rewards,
        settings: s.settings,
        barCollapsed: s.barCollapsed,
      }),
    },
  ),
)

/** Текущее значение шкалы с учётом сегодняшнего прогресса */
export function useLiveResolve(): number {
  return useAppStore((s) =>
    liveResolveValue(
      s.resolve,
      s.tasks,
      s.log,
      s.settings.mechanics,
      todayKeyOf(s.settings),
    ),
  )
}
