/**
 * Абстракция над хранилищем данных приложения.
 *
 * Сейчас единственная реализация — localStorage. Интерфейс совместим со
 * StateStorage из zustand/persist и допускает асинхронные реализации,
 * поэтому в будущем сюда можно добавить CloudAdapter (REST/WebSocket)
 * без переписывания приложения.
 */
export interface StorageAdapter {
  getItem(name: string): string | null | Promise<string | null>
  setItem(name: string, value: string): void | Promise<void>
  removeItem(name: string): void | Promise<void>
}

export const localStorageAdapter: StorageAdapter = {
  getItem: (name) => localStorage.getItem(name),
  setItem: (name, value) => localStorage.setItem(name, value),
  removeItem: (name) => localStorage.removeItem(name),
}

export const STORAGE_KEY = 'resolve-app-data'
