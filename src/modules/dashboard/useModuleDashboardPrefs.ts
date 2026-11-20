import { useCallback, useEffect, useState } from 'react'
import {
  type ChartType,
  type DatePreset,
  type WidgetId,
  moduleDashboards,
} from '@/modules/dashboard/moduleDashboardConfig'

export type WidgetSize = 'sm' | 'md' | 'lg'

type Prefs = {
  widgets: WidgetId[]
  chartType: ChartType
  datePreset: DatePreset
  customFrom: string
  customTo: string
  employeeId: string
  department: string
  sizes: Partial<Record<WidgetId, WidgetSize>>
}

function storageKey(moduleId: string) {
  return `garageone.dashboard.prefs.${moduleId}`
}

function defaults(moduleId: string): Prefs {
  const def = moduleDashboards[moduleId]
  return {
    widgets: [...(def?.defaultWidgets ?? ['kpis', 'chart', 'alerts', 'quickActions'])],
    chartType: 'bar',
    datePreset: 'this_month',
    customFrom: '',
    customTo: '',
    employeeId: '',
    department: '',
    sizes: {},
  }
}

function load(moduleId: string): Prefs {
  try {
    const raw = localStorage.getItem(storageKey(moduleId))
    if (!raw) return defaults(moduleId)
    return { ...defaults(moduleId), ...JSON.parse(raw) }
  } catch {
    return defaults(moduleId)
  }
}

export function useModuleDashboardPrefs(moduleId: string) {
  const [prefs, setPrefs] = useState<Prefs>(() => load(moduleId))

  useEffect(() => {
    setPrefs(load(moduleId))
  }, [moduleId])

  const save = useCallback(
    (next: Prefs) => {
      setPrefs(next)
      localStorage.setItem(storageKey(moduleId), JSON.stringify(next))
    },
    [moduleId],
  )

  const toggleWidget = (id: WidgetId) => {
    const widgets = prefs.widgets.includes(id)
      ? prefs.widgets.filter((w) => w !== id)
      : [...prefs.widgets, id]
    save({ ...prefs, widgets })
  }

  const moveWidget = (id: WidgetId, dir: -1 | 1) => {
    const idx = prefs.widgets.indexOf(id)
    if (idx < 0) return
    const next = [...prefs.widgets]
    const j = idx + dir
    if (j < 0 || j >= next.length) return
    ;[next[idx], next[j]] = [next[j]!, next[idx]!]
    save({ ...prefs, widgets: next })
  }

  const setWidgetSize = (id: WidgetId, size: WidgetSize) => {
    save({ ...prefs, sizes: { ...prefs.sizes, [id]: size } })
  }

  const setChartType = (chartType: ChartType) => save({ ...prefs, chartType })
  const setDatePreset = (datePreset: DatePreset) => save({ ...prefs, datePreset })
  const setCustomRange = (customFrom: string, customTo: string) =>
    save({ ...prefs, customFrom, customTo, datePreset: 'custom' })
  const setEmployeeId = (employeeId: string) => save({ ...prefs, employeeId })
  const setDepartment = (department: string) => save({ ...prefs, department })

  const restoreDefaults = () => save(defaults(moduleId))

  return {
    prefs,
    toggleWidget,
    moveWidget,
    setWidgetSize,
    setChartType,
    setDatePreset,
    setCustomRange,
    setEmployeeId,
    setDepartment,
    restoreDefaults,
  }
}
