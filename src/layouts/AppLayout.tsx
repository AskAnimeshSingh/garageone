import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  Sparkles,
  UserRound,
  Wrench,
  Zap,
} from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { useAuthStore } from '@/shared/stores/authStore'
import {
  useWorkshopStore,
  type WorkshopSelection,
} from '@/shared/stores/workshopStore'
import { ROLE_LABELS } from '@/shared/types'
import {
  userCanOpenQcPortal,
  userCanOpenTechnicianPortal,
} from '@/shared/utils/roleAccess'
import { userCanSwitchWorkshops } from '@/shared/utils/workshopAccess'
import { planAllowsModule } from '@/shared/utils/portalAccess'
import { Button } from '@/shared/components/ui/Button'
import { NotificationsBell } from '@/shared/components/NotificationsBell'
import { GlobalSearch } from '@/shared/components/GlobalSearch'
import { useRealtime } from '@/shared/hooks/useRealtime'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useBranding } from '@/shared/hooks/useBranding'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  findGroupIdForPath,
  findModuleIdForPath,
  navModules,
  pageIsActive,
  type NavGroup,
  type NavModule,
  type NavPage,
} from '@/layouts/navModules'

const SIDEBAR_COLLAPSE_KEY = 'garageone-l2-collapsed'
const L3_FLYOUT_WIDTH = 224

export function AppLayout() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const selectedWorkshopId = useWorkshopStore((s) => s.selectedWorkshopId)
  const setSelectedWorkshopId = useWorkshopStore((s) => s.setSelectedWorkshopId)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const { can, permissions } = usePermissions()
  const { appName, sidebarLogoSrc, branding } = useBranding()
  useRealtime()

  const [quickOpen, setQuickOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [workshopOpen, setWorkshopOpen] = useState(false)
  const [flyoutGroupId, setFlyoutGroupId] = useState<string | null>(null)
  const [flyoutPos, setFlyoutPos] = useState<{ top: number; left: number } | null>(
    null,
  )
  const [l2Collapsed, setL2Collapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1'
    } catch {
      return false
    }
  })
  /** PRD: hover primary rail temporarily reveals L2 without pinning */
  const [l2Hover, setL2Hover] = useState(false)
  const menusRef = useRef<HTMLDivElement>(null)
  const l2Ref = useRef<HTMLElement>(null)
  const flyoutRef = useRef<HTMLDivElement>(null)
  const l1Ref = useRef<HTMLElement>(null)
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearHoverClose = () => {
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current)
      hoverCloseTimer.current = null
    }
  }

  const scheduleHoverClose = () => {
    clearHoverClose()
    hoverCloseTimer.current = setTimeout(() => setL2Hover(false), 180)
  }

  const openL2Hover = () => {
    clearHoverClose()
    setL2Hover(true)
  }

  const closeFlyout = () => {
    setFlyoutGroupId(null)
    setFlyoutPos(null)
  }

  const openFlyoutAt = (groupId: string, el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    const rtl = i18n.dir() === 'rtl'
    const left = rtl ? rect.left - L3_FLYOUT_WIDTH - 4 : rect.right + 4
    const top = Math.max(8, Math.min(rect.top, window.innerHeight - 280))
    setFlyoutGroupId(groupId)
    setFlyoutPos({ top, left })
  }

  const canSwitchWorkshops = userCanSwitchWorkshops(user)
  const workshops = user?.workshops ?? []

  const workshopLabel = useMemo(() => {
    if (!canSwitchWorkshops) return user?.branchName || user?.tenantName || 'Workshop'
    if (selectedWorkshopId === 'all') return 'All workshops'
    return (
      workshops.find((w) => w.id === selectedWorkshopId)?.name ||
      user?.branchName ||
      'Workshop'
    )
  }, [
    canSwitchWorkshops,
    selectedWorkshopId,
    workshops,
    user?.branchName,
    user?.tenantName,
  ])

  const selectWorkshop = (id: WorkshopSelection) => {
    setSelectedWorkshopId(id)
    setWorkshopOpen(false)
    void queryClient.invalidateQueries()
  }

  const visibleModules = useMemo(() => {
    return navModules
      .filter((mod) => planAllowsModule(user?.planFeatures, mod.id))
      .map((mod) => ({
        ...mod,
        groups: mod.groups
          .map((group) => ({
            ...group,
            pages: group.pages.filter((page) => can(page.permission)),
          }))
          .filter((group) => group.pages.length > 0),
      }))
      .filter((mod) => mod.groups.length > 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissions, user?.planFeatures])

  const routeModuleId = findModuleIdForPath(location.pathname)
  const [activeModuleId, setActiveModuleId] = useState(routeModuleId)

  useEffect(() => {
    if (visibleModules.some((m) => m.id === routeModuleId)) {
      setActiveModuleId(routeModuleId)
    } else if (visibleModules[0]) {
      setActiveModuleId(visibleModules[0].id)
    }
  }, [routeModuleId, visibleModules])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!menusRef.current?.contains(e.target as Node)) {
        setQuickOpen(false)
        setShortcutsOpen(false)
        setProfileOpen(false)
        setWorkshopOpen(false)
      }
      const target = e.target as Node
      if (
        !l2Ref.current?.contains(target) &&
        !flyoutRef.current?.contains(target)
      ) {
        closeFlyout()
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => {
    closeFlyout()
  }, [location.pathname, activeModuleId])

  useEffect(() => {
    const nav = l2Ref.current?.querySelector('[data-l2-nav]')
    if (!nav) return
    const onScroll = () => closeFlyout()
    nav.addEventListener('scroll', onScroll, { passive: true })
    return () => nav.removeEventListener('scroll', onScroll)
  }, [l2Collapsed, activeModuleId])

  const activeModule: NavModule | undefined =
    visibleModules.find((m) => m.id === activeModuleId) ?? visibleModules[0]

  const activeGroupId = activeModule
    ? findGroupIdForPath(activeModule.id, location.pathname)
    : null

  const persistL2Collapsed = (next: boolean) => {
    setL2Collapsed(next)
    try {
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? '1' : '0')
    } catch {
      /* ignore */
    }
  }

  const collapseL2 = () => {
    closeFlyout()
    setL2Hover(false)
    persistL2Collapsed(true)
  }

  const toggleL2 = () => {
    persistL2Collapsed(!l2Collapsed)
  }

  const quickActions = [
    { to: '/repair-orders/new', label: 'New repair order' },
    { to: '/bookings/new', label: 'New booking' },
    { to: '/customers/new', label: 'New customer' },
    { to: '/estimations/new', label: 'New estimation' },
    { to: '/parts/new', label: 'Add part' },
  ]

  const shortcuts = [
    { to: activeModule?.dashboardPath || '/', label: 'Module dashboard' },
    { to: '/job-board', label: 'Job board' },
    { to: activeModule?.reportsPath || '/reports', label: 'Reports' },
    { to: '/notifications', label: 'Notifications' },
    { to: '/accounting', label: 'Invoicing' },
  ]

  const toggleLang = () => {
    void i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')
  }

  const signOut = () => {
    logout()
    navigate('/login')
  }

  const selectModule = (mod: NavModule) => {
    setActiveModuleId(mod.id)
    closeFlyout()
    // Level 1 click always opens Level 2
    persistL2Collapsed(false)
    navigate(mod.dashboardPath)
  }

  const openGroup = (group: NavGroup, el?: HTMLElement | null) => {
    if (group.pages.length === 1) {
      navigate(group.pages[0]!.to)
      collapseL2()
      return
    }
    if (flyoutGroupId === group.id) {
      closeFlyout()
      return
    }
    if (el) openFlyoutAt(group.id, el)
    else setFlyoutGroupId(group.id)
  }

  const onPageNavigate = () => {
    collapseL2()
  }

  const showReports =
    activeModule?.reportsPath &&
    (!activeModule.reportsPermission || can(activeModule.reportsPermission))
  const showSettings =
    activeModule?.settingsPath &&
    (!activeModule.settingsPermission || can(activeModule.settingsPermission))

  const flyoutGroup =
    activeModule?.groups.find((g) => g.id === flyoutGroupId) ?? null

  const showL2 = !l2Collapsed || l2Hover
  const l2AsOverlay = l2Collapsed && l2Hover

  return (
    <div
      className={cn(
        'min-h-screen overflow-x-hidden bg-[var(--app-bg)] text-[var(--app-text)] lg:grid',
        l2Collapsed
          ? 'lg:grid-cols-[72px_minmax(0,1fr)]'
          : 'lg:grid-cols-[72px_240px_minmax(0,1fr)]',
      )}
    >
      {/* Level 1 — module icons (hover edge reveals L2) */}
      <aside
        ref={l1Ref}
        onMouseEnter={openL2Hover}
        onMouseLeave={scheduleHoverClose}
        className="app-rail-gradient z-40 flex border-b border-white/10 text-[var(--app-sidebar-text)] lg:sticky lg:top-0 lg:h-svh lg:flex-col lg:border-b-0 lg:border-r lg:border-white/10"
      >
        <div className="flex shrink-0 items-center justify-center px-2 py-4 lg:px-0">
          {sidebarLogoSrc ? (
            <img
              src={sidebarLogoSrc}
              alt={appName}
              className="h-10 w-10 rounded-lg bg-white/10 object-contain p-1"
            />
          ) : (
            <span
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--app-button)]"
              title={appName}
            >
              <Wrench className="h-5 w-5" />
            </span>
          )}
        </div>

        <nav className="flex flex-1 gap-1 overflow-x-auto px-2 pb-2 lg:flex-col lg:items-center lg:overflow-y-auto lg:overflow-x-hidden lg:px-0 lg:pb-3">
          {visibleModules.map((mod) => {
            const isActive = activeModule?.id === mod.id
            return (
              <button
                key={mod.id}
                type="button"
                title={t(mod.labelKey)}
                aria-label={t(mod.labelKey)}
                onClick={() => selectModule(mod)}
                className={cn(
                  'group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition',
                  isActive
                    ? 'bg-white/15 text-white ring-1 ring-white/25'
                    : 'text-white/70 hover:bg-white/10 hover:text-white',
                )}
              >
                {mod.iconSrc ? (
                  <img
                    src={mod.iconSrc}
                    alt=""
                    aria-hidden
                    className="h-6 w-6 object-contain brightness-0 invert"
                  />
                ) : (
                  <mod.icon className="h-5 w-5 stroke-[1.75]" />
                )}
                <span
                  className={cn(
                    'pointer-events-none absolute start-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--app-sidebar)] px-2.5 py-1.5 text-xs font-medium text-white shadow-lg ring-1 ring-white/10',
                    'lg:group-hover:block',
                  )}
                >
                  {t(mod.labelKey)}
                </span>
              </button>
            )
          })}
        </nav>

        <div className="mt-auto hidden shrink-0 flex-col items-center gap-2 border-t border-white/10 py-3 lg:flex">
          <button
            type="button"
            title={l2Collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
            onClick={toggleL2}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            {l2Collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Level 2 — pinned in grid, or hover overlay when collapsed */}
      {showL2 && (
        <aside
          ref={l2Ref}
          onMouseEnter={openL2Hover}
          onMouseLeave={() => {
            scheduleHoverClose()
            if (l2AsOverlay) closeFlyout()
          }}
          className={cn(
            'app-sidebar-gradient relative z-50 hidden min-w-0 flex-col border-r border-steel-200 lg:flex lg:h-svh',
            l2AsOverlay
              ? 'fixed start-[72px] top-0 w-60 shadow-2xl'
              : 'lg:sticky lg:top-0',
          )}
        >
          <div className="shrink-0 px-4 pb-3 pt-5 text-white">
            <p className="font-mono text-[10px] tracking-[0.16em] text-white/75 uppercase">
              {appName}
            </p>
            <div className="mt-1 flex items-start justify-between gap-2">
              <p className="truncate text-sm font-semibold drop-shadow-sm">
                {activeModule ? t(activeModule.labelKey) : t('common.adminPanel')}
              </p>
              <button
                type="button"
                title={t('nav.collapseSidebar')}
                onClick={toggleL2}
                className="rounded-md p-1 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>

          <nav
            data-l2-nav
            className="relative min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-2 pb-2 pt-1"
          >
            {activeModule?.groups.map((group) => {
              const groupActive = activeGroupId === group.id
              const open = flyoutGroupId === group.id
              const hasFlyout = group.pages.length > 1
              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    onMouseEnter={(e) => {
                      if (hasFlyout) openFlyoutAt(group.id, e.currentTarget)
                    }}
                    onClick={(e) => openGroup(group, e.currentTarget)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-start text-sm transition',
                      groupActive || open
                        ? 'bg-white font-medium text-[var(--app-sidebar)] shadow-sm'
                        : 'text-white/85 hover:bg-white/10 hover:text-white',
                    )}
                  >
                    <group.icon className="h-4 w-4 shrink-0 stroke-[1.75]" />
                    <span className="min-w-0 flex-1 truncate">{t(group.labelKey)}</span>
                    {hasFlyout && (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    )}
                  </button>
                </div>
              )
            })}
          </nav>

          {/* Reports + Settings pinned last */}
          <div className="shrink-0 space-y-0.5 border-t border-white/10 bg-black/10 px-2 py-3 backdrop-blur-sm">
            {showReports && (
              <NavLink
                to={activeModule!.reportsPath!}
                onClick={onPageNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm no-underline transition',
                    isActive
                      ? 'bg-white font-medium text-[var(--app-sidebar)]'
                      : 'text-white/85 hover:bg-white/10 hover:text-white',
                  )
                }
              >
                <BarChart3 className="h-4 w-4 shrink-0" />
                {t('nav.reports')}
              </NavLink>
            )}
            {showSettings && (
              <NavLink
                to={activeModule!.settingsPath!}
                onClick={onPageNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm no-underline transition',
                    isActive
                      ? 'bg-white font-medium text-[var(--app-sidebar)]'
                      : 'text-white/85 hover:bg-white/10 hover:text-white',
                  )
                }
              >
                <Settings2 className="h-4 w-4 shrink-0" />
                {t('nav.settings')}
              </NavLink>
            )}
          </div>
        </aside>
      )}

      {/* Level 3 flyout — portaled so it sits above main content */}
      {flyoutGroup &&
        flyoutPos &&
        showL2 &&
        createPortal(
          <div
            ref={flyoutRef}
            role="menu"
            style={{
              top: flyoutPos.top,
              left: flyoutPos.left,
              width: L3_FLYOUT_WIDTH,
            }}
            className="fixed z-[200] rounded-lg border border-steel-200 bg-white p-1.5 shadow-2xl"
            onMouseLeave={closeFlyout}
          >
            <p className="px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-steel-400 uppercase">
              {t(flyoutGroup.labelKey)}
            </p>
            {flyoutGroup.pages.map((page) => (
              <FlyoutLink
                key={page.to}
                page={page}
                label={t(page.labelKey)}
                onNavigate={onPageNavigate}
              />
            ))}
          </div>,
          document.body,
        )}

      {/* Mobile secondary strip */}
      <div className="min-w-0 border-b border-steel-200 bg-white lg:hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <p className="text-sm font-semibold text-steel-900">
            {activeModule ? t(activeModule.labelKey) : t('common.adminPanel')}
          </p>
          <Button variant="secondary" size="sm" onClick={signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2">
          {activeModule?.groups.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => openGroup(group)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap transition',
                activeGroupId === group.id
                  ? 'bg-steel-100 font-medium text-steel-900'
                  : 'text-steel-600 hover:bg-steel-50',
              )}
            >
              <group.icon className="h-4 w-4 shrink-0" />
              {t(group.labelKey)}
            </button>
          ))}
          {showReports && (
            <NavLink
              to={activeModule!.reportsPath!}
              className="inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm text-steel-600 no-underline hover:bg-steel-50"
            >
              <BarChart3 className="h-4 w-4" />
              {t('nav.reports')}
            </NavLink>
          )}
          {showSettings && (
            <NavLink
              to={activeModule!.settingsPath!}
              className="inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm text-steel-600 no-underline hover:bg-steel-50"
            >
              <Settings2 className="h-4 w-4" />
              {t('nav.settings')}
            </NavLink>
          )}
        </nav>
        {flyoutGroupId && (
          <div className="flex gap-1 overflow-x-auto border-t border-steel-100 bg-steel-50 px-2 py-2">
            {activeModule?.groups
              .find((g) => g.id === flyoutGroupId)
              ?.pages.map((page) => (
                <NavLink
                  key={page.to}
                  to={page.to}
                  end={page.end}
                  onClick={closeFlyout}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-xs no-underline',
                      isActive || pageIsActive(location.pathname, page)
                        ? 'bg-white font-medium text-[var(--app-sidebar)] shadow-sm'
                        : 'text-steel-600',
                    )
                  }
                >
                  <page.icon className="h-3.5 w-3.5" />
                  {t(page.labelKey)}
                </NavLink>
              ))}
          </div>
        )}
      </div>

      <div
        className={cn(
          'min-w-0 overflow-x-hidden',
          !l2Collapsed && 'lg:col-start-3',
          l2Collapsed && 'lg:col-start-2',
        )}
      >
        {branding.maintenanceMode && (
          <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 sm:px-6">
            {branding.maintenanceMessage || 'System under maintenance.'}
          </div>
        )}

        <header className="sticky top-0 z-20 border-b border-steel-200 bg-white/95 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
            {l2Collapsed && (
              <button
                type="button"
                title={t('nav.expandSidebar')}
                onClick={toggleL2}
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md border border-steel-200 text-steel-600 hover:bg-steel-50 lg:inline-flex"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <div className="relative min-w-0 shrink-0">
              {canSwitchWorkshops ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setWorkshopOpen((v) => !v)
                      setQuickOpen(false)
                      setShortcutsOpen(false)
                      setProfileOpen(false)
                    }}
                    className="flex max-w-[160px] items-center gap-2 rounded-md border border-steel-200 bg-steel-50 px-2.5 py-2 text-start transition hover:border-steel-300 hover:bg-white sm:max-w-[220px]"
                    title={workshopLabel}
                  >
                    <Building2 className="h-4 w-4 shrink-0 text-steel-500" />
                    <div className="min-w-0">
                      <p className="truncate text-[10px] text-steel-500 sm:text-xs">Workshop</p>
                      <p className="truncate text-xs font-semibold text-steel-900 sm:text-sm">
                        {workshopLabel}
                      </p>
                    </div>
                  </button>
                  {workshopOpen && (
                    <div className="absolute start-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-md border border-steel-200 bg-white p-1 shadow-lg">
                      <button
                        type="button"
                        className={cn(
                          'block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-steel-50',
                          selectedWorkshopId === 'all'
                            ? 'bg-steel-100 font-medium text-steel-900'
                            : 'text-steel-800',
                        )}
                        onClick={() => selectWorkshop('all')}
                      >
                        All workshops
                      </button>
                      <div className="my-1 border-t border-steel-100" />
                      {workshops.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          className={cn(
                            'block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-steel-50',
                            selectedWorkshopId === w.id
                              ? 'bg-steel-100 font-medium text-steel-900'
                              : 'text-steel-800',
                          )}
                          onClick={() => selectWorkshop(w.id)}
                        >
                          {w.name}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div
                  className="flex max-w-[150px] items-center gap-2 rounded-md border border-steel-200 bg-steel-50 px-2.5 py-2 sm:max-w-[200px]"
                  title={workshopLabel}
                >
                  <Building2 className="h-4 w-4 shrink-0 text-steel-500" />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] text-steel-500 sm:text-xs">
                      Current branch
                    </p>
                    <p className="truncate text-xs font-semibold text-steel-900 sm:text-sm">
                      {workshopLabel}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <GlobalSearch />

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5" ref={menusRef}>
              <NotificationsBell />

              <div className="relative">
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  className="px-2.5"
                  title="Quick actions"
                  onClick={() => {
                    setQuickOpen((v) => !v)
                    setShortcutsOpen(false)
                    setProfileOpen(false)
                    setWorkshopOpen(false)
                  }}
                >
                  <Zap className="h-4 w-4" />
                  <span className="sr-only">Quick actions</span>
                </Button>
                {quickOpen && (
                  <div className="absolute end-0 z-50 mt-2 w-56 rounded-md border border-steel-200 bg-white p-1 shadow-lg">
                    {quickActions.map((a) => (
                      <button
                        key={a.to}
                        type="button"
                        className="block w-full rounded-md px-3 py-2 text-left text-sm text-steel-800 hover:bg-steel-50"
                        onClick={() => {
                          setQuickOpen(false)
                          navigate(a.to)
                        }}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative hidden sm:block">
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  className="px-2.5"
                  title="Shortcuts"
                  onClick={() => {
                    setShortcutsOpen((v) => !v)
                    setQuickOpen(false)
                    setProfileOpen(false)
                    setWorkshopOpen(false)
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                  <span className="sr-only">Shortcuts</span>
                </Button>
                {shortcutsOpen && (
                  <div className="absolute end-0 z-50 mt-2 w-56 rounded-md border border-steel-200 bg-white p-1 shadow-lg">
                    {shortcuts.map((a) => (
                      <button
                        key={a.to + a.label}
                        type="button"
                        className="block w-full rounded-md px-3 py-2 text-left text-sm text-steel-800 hover:bg-steel-50"
                        onClick={() => {
                          setShortcutsOpen(false)
                          navigate(a.to)
                        }}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Button
                variant="secondary"
                size="sm"
                className="px-2.5"
                onClick={toggleLang}
                type="button"
                title={i18n.language === 'ar' ? 'English' : 'Arabic'}
              >
                {i18n.language === 'ar' ? 'EN' : 'AR'}
              </Button>

              <div className="relative">
                <button
                  type="button"
                  title={user?.name || 'Profile'}
                  aria-label="User profile"
                  aria-expanded={profileOpen}
                  onClick={() => {
                    setProfileOpen((v) => !v)
                    setQuickOpen(false)
                    setShortcutsOpen(false)
                    setWorkshopOpen(false)
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-steel-200 bg-[var(--app-sidebar)] text-sm font-semibold text-white transition hover:opacity-90"
                >
                  {(user?.name ?? '?').slice(0, 1).toUpperCase()}
                </button>
                {profileOpen && (
                  <div className="absolute end-0 z-50 mt-2 w-64 rounded-md border border-steel-200 bg-white p-3 shadow-lg">
                    <div className="mb-2 flex items-start gap-3 border-b border-steel-100 pb-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--app-sidebar)] text-sm font-semibold text-white">
                        {(user?.name ?? '?').slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-steel-900">
                          {user?.name}
                        </p>
                        <p className="truncate text-xs text-steel-500">
                          {user ? ROLE_LABELS[user.role] : ''}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-steel-400">
                          {user?.branchName}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-steel-800 hover:bg-steel-50"
                      onClick={() => {
                        setProfileOpen(false)
                        navigate('/notifications')
                      }}
                    >
                      <Bell className="h-4 w-4" />
                      Notifications center
                    </button>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-steel-800 hover:bg-steel-50"
                      onClick={() => {
                        setProfileOpen(false)
                        navigate('/settings/security')
                      }}
                    >
                      <UserRound className="h-4 w-4" />
                      Security settings
                    </button>
                    {userCanOpenTechnicianPortal(user) && (
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-steel-800 hover:bg-steel-50"
                        onClick={() => {
                          setProfileOpen(false)
                          navigate('/portal/technician')
                        }}
                      >
                        <Wrench className="h-4 w-4" />
                        Open technician portal
                      </button>
                    )}
                    {userCanOpenQcPortal(user) && (
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-steel-800 hover:bg-steel-50"
                        onClick={() => {
                          setProfileOpen(false)
                          navigate('/portal/qc')
                        }}
                      >
                        <Settings2 className="h-4 w-4" />
                        Open QC portal
                      </button>
                    )}
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-steel-800 hover:bg-steel-50"
                      onClick={signOut}
                    >
                      <LogOut className="h-4 w-4" />
                      {t('common.signOut')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="min-w-0 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function FlyoutLink({
  page,
  label,
  onNavigate,
}: {
  page: NavPage
  label: string
  onNavigate: () => void
}) {
  const location = useLocation()
  const active = pageIsActive(location.pathname, page)
  return (
    <NavLink
      to={page.to}
      end={page.end}
      onClick={onNavigate}
      className={cn(
        'flex items-center gap-2 rounded-md px-2.5 py-2 text-sm no-underline transition',
        active
          ? 'bg-[var(--app-sidebar)] font-medium text-white'
          : 'text-steel-800 hover:bg-steel-50',
      )}
    >
      <page.icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  )
}
