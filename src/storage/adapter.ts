import { SCHEMA_VERSION } from '../types'
import {
  migratePersistedState,
  type PersistedAppState,
} from './persistence'

export const STORAGE_KEY = 'resolve-app-data'

/** Доменный контракт: будущий CloudAdapter реализует тот же API. */
export interface AppStorageAdapter {
  load(): PersistedAppState | null | Promise<PersistedAppState | null>
  save(data: PersistedAppState): void | Promise<void>
  clear(): void | Promise<void>
}

export const localAppStorage: AppStorageAdapter = {
  load: () => {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as unknown
      const state =
        typeof parsed === 'object' && parsed !== null && 'state' in parsed
          ? (parsed as { state: unknown }).state
          : parsed
      return migratePersistedState(state)
    } catch {
      return null
    }
  },
  save: (data) => localStorage.setItem(STORAGE_KEY, JSON.stringify(data)),
  clear: () => localStorage.removeItem(STORAGE_KEY),
}

interface ZustandStateStorage {
  getItem(name: string): string | null | Promise<string | null>
  setItem(name: string, value: string): void | Promise<void>
  removeItem(name: string): void | Promise<void>
}

/** Мост доменного адаптера к формату zustand/persist. */
export function toZustandStorage(adapter: AppStorageAdapter): ZustandStateStorage {
  const wrap = (state: PersistedAppState | null) =>
    state ? JSON.stringify({ state, version: SCHEMA_VERSION }) : null

  return {
    getItem: () => {
      const result = adapter.load()
      return result instanceof Promise ? result.then(wrap) : wrap(result)
    },
    setItem: (_name, value) => {
      const parsed = JSON.parse(value) as { state?: unknown }
      return adapter.save(migratePersistedState(parsed.state))
    },
    removeItem: () => adapter.clear(),
  }
}

export const zustandStorage = toZustandStorage(localAppStorage)
