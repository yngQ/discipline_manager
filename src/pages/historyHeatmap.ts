export type HeatmapDayCell = {
  key: string
  future: boolean
  isToday: boolean
  ratio: number | null
}

/** Дни для таблицы: без будущих, newest-first (включая дни без задач). */
export function heatmapTableRows(weeks: HeatmapDayCell[][]): HeatmapDayCell[] {
  return weeks
    .flat()
    .filter((day) => !day.future)
    .reverse()
}

/** Соседняя ячейка по сетке недель×дней, если она не в будущем. */
export function heatmapNeighbor(
  weeks: HeatmapDayCell[][],
  fromKey: string,
  dWeek: number,
  dDay: number,
): HeatmapDayCell | null {
  for (let wi = 0; wi < weeks.length; wi++) {
    const week = weeks[wi]
    for (let di = 0; di < week.length; di++) {
      if (week[di].key !== fromKey) continue
      const nextWeek = weeks[wi + dWeek]
      const next = nextWeek?.[di + dDay]
      if (!next || next.future) return null
      return next
    }
  }
  return null
}

/**
 * Ключ для подписи/подсветки: hover → keyboard focus (пока виджет в фокусе) → pin → fallback.
 * После mouseLeave hover сбрасывается, но focusKey сохраняется — detail не должен прыгать.
 */
export function resolveInspectKey(opts: {
  hoverKey: string | null
  focusKey: string | null
  pinnedKey: string | null
  containerFocused: boolean
  fallbackKey: string
}): string {
  return (
    opts.hoverKey ??
    (opts.containerFocused ? opts.focusKey : null) ??
    opts.pinnedKey ??
    opts.fallbackKey
  )
}

/**
 * Single-select: пока виджет в фокусе selected === active (как activedescendant).
 * После blur остаётся pin, если был закреплён.
 */
export function resolveSelectedKey(opts: {
  pinnedKey: string | null
  activeKey: string
  containerFocused: boolean
}): string | null {
  if (opts.containerFocused) return opts.activeKey
  return opts.pinnedKey
}
