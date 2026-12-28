import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import { zhTW } from 'date-fns/locale';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  Moon,
  PanelLeftOpen,
  Plus,
  Printer,
  Search,
  Settings,
  StickyNote,
  Sun,
} from 'lucide-react';
import { ActivityDrawer } from './components/ActivityDrawer';
import { AuthScreen } from './components/AuthScreen';
import { CalendarViews } from './components/CalendarViews';
import { EventDetailDrawer } from './components/EventDetailDrawer';
import { EventModal } from './components/EventModal';
import { KeepDrawer } from './components/KeepDrawer';
import { SearchModal } from './components/SearchModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { exportEventsToIcs, parseIcsEvents } from './lib/ics';
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushStatus,
  sendLocalTestNotification,
  subscribeForegroundPush,
  type PushStatus,
} from './lib/push';
import { computeRescheduledEvent, expandEventsInRange } from './lib/recurrence';
import {
  getDgpaAutoSyncEnabled,
  getDgpaSyncMeta,
  setDgpaAutoSyncEnabled,
  syncDgpaYear,
} from './lib/taiwanCalendar';
import {
  addEventExdate,
  clearActivities,
  createCalendar,
  createLabel,
  createMemo,
  deleteCalendar,
  deleteEvent,
  deleteLabel,
  deleteMemo,
  joinCalendarByInviteCode,
  logActivity,
  logoutUser,
  regenerateInviteCode,
  removeCalendarMember,
  saveEvent,
  subscribeActivities,
  subscribeAuth,
  subscribeCalendars,
  subscribeEvents,
  subscribeLabels,
  subscribeMemos,
  toggleMemo,
  updateCalendar,
  updateLabel,
} from './lib/storage';
import type {
  ActivityItem,
  AppTheme,
  CalendarEvent,
  CalendarLabel,
  CalendarMemo,
  EventInstance,
  SharedCalendar,
  UserProfile,
  ViewMode,
} from './types/calendar';

export interface TreeCalAppProps {
  healthMiniLabel?: string;
  onOpenHealth?: () => void;
}

export function TreeCalApp({ healthMiniLabel, onOpenHealth }: TreeCalAppProps = {}) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [calendars, setCalendars] = useState<SharedCalendar[]>([]);
  const [activeCalendarId, setActiveCalendarId] = useState<string | null>(null);
  const [visibleCalendarIds, setVisibleCalendarIds] = useState<Set<string>>(new Set());
  const [labelsByCal, setLabelsByCal] = useState<Record<string, CalendarLabel[]>>({});
  const [eventsByCal, setEventsByCal] = useState<Record<string, CalendarEvent[]>>({});
  const [activitiesByCal, setActivitiesByCal] = useState<Record<string, ActivityItem[]>>({});
  const [hiddenLabelIds, setHiddenLabelIds] = useState<Set<string>>(new Set());
  const [memos, setMemos] = useState<CalendarMemo[]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('treecal_theme') === 'dark';
  });

  const [appTheme, setAppTheme] = useState<AppTheme>(() => {
    const saved = localStorage.getItem('treecal_style_theme');
    if (saved === 'glass' || saved === 'editorial' || saved === 'contrast' || saved === 'modern') {
      return saved;
    }
    if (saved === 'pastel') return 'glass';
    if (saved === 'minimal') return 'editorial';
    if (saved === 'ocean') return 'contrast';
    return 'modern';
  });

  const [dgpaAutoSync, setDgpaAutoSync] = useState<boolean>(() => getDgpaAutoSyncEnabled());
  const [dgpaSyncing, setDgpaSyncing] = useState<boolean>(false);
  const [dgpaVersion, setDgpaVersion] = useState<number>(0);
  const [printFestivalIcons, setPrintFestivalIcons] = useState<boolean>(() => {
    return localStorage.getItem('treecal_print_icons') === 'true';
  });
  const [pushStatus, setPushStatus] = useState<PushStatus>(() => getPushStatus());
  const [pushBusy, setPushBusy] = useState(false);

  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(() => new Date().getFullYear());
  const [jumpDateInput, setJumpDateInput] = useState<string>(() =>
    format(new Date(), 'yyyy-MM-dd')
  );
  const [keepOpen, setKeepOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [lastSeenActivityAt, setLastSeenActivityAt] = useState<number>(() => {
    const saved = Number(localStorage.getItem('treecal_last_seen_activity') || '0');
    if (saved > 0) return saved;
    const now = Date.now();
    localStorage.setItem('treecal_last_seen_activity', String(now));
    return now;
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialDate, setModalInitialDate] = useState<Date>(() => new Date());
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [editingOccurrenceStart, setEditingOccurrenceStart] = useState<Date | null>(null);
  const [modalPrefill, setModalPrefill] = useState<{ title: string; description: string }>({
    title: '',
    description: '',
  });
  const [activeInstance, setActiveInstance] = useState<EventInstance | null>(null);
  const [toast, setToast] = useState<string>('');
  const icsInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  // Sync dark mode class & visual theme on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('treecal_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.dataset.theme = appTheme;
    localStorage.setItem('treecal_style_theme', appTheme);
  }, [appTheme]);

  // Keep iOS Safari / PWA status bar theme-color matched to the solid header background
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const color = darkMode
      ? appTheme === 'glass'
        ? '#020617'
        : '#0f172a'
      : appTheme === 'editorial'
      ? '#FAF8F5'
      : appTheme === 'glass'
      ? '#f0f9ff'
      : '#ffffff';
    meta.setAttribute('content', color);
  }, [darkMode, appTheme]);

  // Listen for foreground FCM push notifications when app tab is open
  useEffect(() => {
    if (!user) return;
    return subscribeForegroundPush((title, body) => {
      showToast(body ? `${title}：${body}` : title);
    });
  }, [user]);

  // Auto-sync Taiwan DGPA holidays & makeup workdays for currently viewed year
  const viewedYear = currentDate.getFullYear();
  useEffect(() => {
    if (!dgpaAutoSync) return;
    let cancelled = false;
    syncDgpaYear(viewedYear, false)
      .then((res) => {
        if (!cancelled && res.updated) {
          setDgpaVersion((v) => v + 1);
        }
      })
      .catch(() => {
        // silent fallback to built-in holidays when offline or year not published yet
      });
    return () => {
      cancelled = true;
    };
  }, [viewedYear, dgpaAutoSync]);

  const handleManualDgpaSync = async () => {
    if (dgpaSyncing) return;
    setDgpaSyncing(true);
    try {
      const res = await syncDgpaYear(viewedYear, true);
      setDgpaVersion((v) => v + 1);
      showToast(
        `已同步 ${viewedYear} 年人事總處行事曆（假日 ${res.holidayCount} 天、補班 ${res.makeupWorkdayCount} 天）`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '同步失敗，請稍後再試');
    } finally {
      setDgpaSyncing(false);
    }
  };

  const dgpaSyncMeta = useMemo(
    () => getDgpaSyncMeta(viewedYear),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewedYear, dgpaVersion]
  );

  // Auth subscription
  useEffect(() => {
    return subscribeAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  // Calendars subscription + auto-create first calendar if empty
  useEffect(() => {
    if (!user) {
      setCalendars([]);
      setActiveCalendarId(null);
      return;
    }
    return subscribeCalendars(user, async (list) => {
      setCalendars(list);
      if (list.length === 0) {
        const newId = await createCalendar(user, '我的共享日曆', '#10b981');
        setActiveCalendarId(newId);
      } else {
        setActiveCalendarId((prev) =>
          prev && list.some((c) => c.id === prev) ? prev : list[0].id
        );
        // Auto-include newly created/joined calendars into visible overlay set
        setVisibleCalendarIds((prev) => {
          if (prev.size === 0) {
            return new Set(list.map((c) => c.id));
          }
          const next = new Set(prev);
          const validIds = new Set(list.map((c) => c.id));
          for (const id of next) {
            if (!validIds.has(id)) next.delete(id);
          }
          return next.size > 0 ? next : new Set([list[0].id]);
        });
      }
    });
  }, [user]);

  // Auto-join calendar if URL contains ?invite=CODE
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('invite');
    if (!inviteCode) return;

    joinCalendarByInviteCode(user, inviteCode)
      .then(({ calendar: cal, alreadyMember }) => {
        setActiveCalendarId(cal.id);
        setVisibleCalendarIds((prev) => new Set([...prev, cal.id]));
        showToast(
          alreadyMember
            ? `你已經是「${cal.name}」的成員了`
            : `已加入共享日曆「${cal.name}」`
        );
        const url = new URL(window.location.href);
        url.searchParams.delete('invite');
        window.history.replaceState({}, '', url.toString());
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : '邀請碼無效');
      });
  }, [user]);

  // Subscribe to labels & events for ALL user calendars so multi-calendar overlay is instant
  const calendarIdsKey = calendars.map((c) => c.id).join(',');
  useEffect(() => {
    if (!user || calendars.length === 0) {
      setLabelsByCal({});
      setEventsByCal({});
      setActivitiesByCal({});
      return;
    }
    const unsubs: Array<() => void> = [];
    for (const cal of calendars) {
      unsubs.push(
        subscribeLabels(user, cal.id, (calLabels) => {
          setLabelsByCal((prev) => ({ ...prev, [cal.id]: calLabels }));
        })
      );
      unsubs.push(
        subscribeEvents(user, cal.id, (calEvents) => {
          setEventsByCal((prev) => ({ ...prev, [cal.id]: calEvents }));
        })
      );
      unsubs.push(
        subscribeActivities(user, cal.id, (calActs) => {
          setActivitiesByCal((prev) => ({ ...prev, [cal.id]: calActs }));
        })
      );
    }
    return () => {
      unsubs.forEach((fn) => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, calendarIdsKey]);

  // Subscribe to Keep memos for active calendar
  useEffect(() => {
    if (!user || !activeCalendarId) {
      setMemos([]);
      return;
    }
    return subscribeMemos(user, activeCalendarId, setMemos);
  }, [user, activeCalendarId]);

  const activeLabels = useMemo(
    () => (activeCalendarId ? (labelsByCal[activeCalendarId] ?? []) : []),
    [labelsByCal, activeCalendarId]
  );

  const allVisibleLabels = useMemo(() => {
    const merged: CalendarLabel[] = [];
    for (const cal of calendars) {
      if (visibleCalendarIds.has(cal.id)) {
        merged.push(...(labelsByCal[cal.id] ?? []));
      }
    }
    return merged;
  }, [calendars, visibleCalendarIds, labelsByCal]);

  const events = useMemo(() => {
    const merged: CalendarEvent[] = [];
    for (const cal of calendars) {
      if (visibleCalendarIds.has(cal.id)) {
        merged.push(...(eventsByCal[cal.id] ?? []));
      }
    }
    return merged;
  }, [calendars, visibleCalendarIds, eventsByCal]);

  // Keep activeInstance synced when underlying event is edited or deleted
  useEffect(() => {
    if (!activeInstance) return;
    const updated = events.find((e) => e.id === activeInstance.event.id);
    if (!updated) {
      setActiveInstance(null);
    } else if (updated.updatedAt !== activeInstance.event.updatedAt) {
      setActiveInstance({
        ...activeInstance,
        event: updated,
        start: new Date(updated.startAt),
        end: new Date(updated.endAt),
      });
    }
  }, [events, activeInstance]);

  // Global Escape key handler to close topmost modal / drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (modalOpen) {
        setModalOpen(false);
        setEditingEvent(null);
      } else if (datePickerOpen) {
        setDatePickerOpen(false);
      } else if (settingsOpen) {
        setSettingsOpen(false);
      } else if (searchOpen) {
        setSearchOpen(false);
      } else if (activeInstance) {
        setActiveInstance(null);
      } else if (activityOpen) {
        setActivityOpen(false);
      } else if (keepOpen) {
        setKeepOpen(false);
      } else if (mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, datePickerOpen, settingsOpen, searchOpen, activeInstance, activityOpen, keepOpen, mobileMenuOpen]);

  const activeCalendar = useMemo(
    () => calendars.find((c) => c.id === activeCalendarId) ?? null,
    [calendars, activeCalendarId]
  );

  // Visible date range for expanding recurring events (Monday-first)
  const visibleInstances = useMemo(() => {
    const filtered = events.filter((e) => !hiddenLabelIds.has(e.labelId));
    let rangeStart: Date;
    let rangeEnd: Date;
    if (viewMode === 'month') {
      rangeStart = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
      rangeEnd = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    } else if (viewMode === 'week') {
      rangeStart = startOfWeek(currentDate, { weekStartsOn: 1 });
      rangeEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
    } else {
      rangeStart = new Date(currentDate);
      rangeStart.setHours(0, 0, 0, 0);
      rangeEnd = new Date(currentDate);
      rangeEnd.setHours(23, 59, 59, 999);
    }
    return expandEventsInRange(filtered, rangeStart, rangeEnd);
  }, [events, hiddenLabelIds, viewMode, currentDate]);

  // Upcoming 7 days (today through today + 6 days) for Sidebar
  const upcomingInstances = useMemo(() => {
    const filtered = events.filter((e) => !hiddenLabelIds.has(e.labelId));
    const now = new Date();
    const rangeStart = startOfDay(now);
    const rangeEnd = endOfDay(addDays(now, 6));
    return expandEventsInRange(filtered, rangeStart, rangeEnd);
  }, [events, hiddenLabelIds]);

  const uncheckedMemoCount = useMemo(
    () => memos.filter((m) => !m.checked).length,
    [memos]
  );

  const allActivities = useMemo(() => {
    const merged: ActivityItem[] = [];
    for (const calId of visibleCalendarIds) {
      const list = activitiesByCal[calId];
      if (list) merged.push(...list);
    }
    return merged.sort((a, b) => b.createdAt - a.createdAt).slice(0, 80);
  }, [activitiesByCal, visibleCalendarIds]);

  const unreadActivityCount = useMemo(
    () => allActivities.filter((a) => a.createdAt > lastSeenActivityAt).length,
    [allActivities, lastSeenActivityAt]
  );

  const openActivityDrawer = () => {
    setActivityOpen(true);
    const now = Date.now();
    setLastSeenActivityAt(now);
    localStorage.setItem('treecal_last_seen_activity', String(now));
  };

  if (!authReady) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-400">
        載入中...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const handleNavigate = (dir: -1 | 1) => {
    if (viewMode === 'month') {
      setCurrentDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
    } else if (viewMode === 'week') {
      setCurrentDate((d) => (dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1)));
    } else {
      setCurrentDate((d) => (dir === 1 ? addDays(d, 1) : subDays(d, 1)));
    }
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  const openCreateModal = (date: Date, prefill = { title: '', description: '' }) => {
    setEditingEvent(null);
    setEditingOccurrenceStart(null);
    setModalPrefill(prefill);
    const d = new Date(date);
    if (d.getHours() === 0 && d.getMinutes() === 0) {
      d.setHours(9, 0, 0, 0);
    }
    setModalInitialDate(d);
    setModalOpen(true);
  };

  const handleExportIcs = () => {
    if (!activeCalendar) return;
    const ics = exportEventsToIcs(activeCalendar.name, events);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeCalendar.name}-${format(new Date(), 'yyyyMMdd')}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已匯出 ${events.length} 筆行程 (.ics)`);
  };

  const handleImportIcs = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeCalendarId) return;
    try {
      const text = await file.text();
      const drafts = parseIcsEvents(text);
      if (drafts.length === 0) {
        showToast('找不到可匯入的行程項目');
        return;
      }
      const defaultLabelId = activeLabels[0]?.id ?? '';
      for (const draft of drafts) {
        await saveEvent(user, activeCalendarId, {
          ...draft,
          labelId: defaultLabelId,
        });
      }
      showToast(`已成功匯入 ${drafts.length} 筆行程！`);
    } catch {
      showToast('匯入 .ics 失敗，請確認檔案格式');
    }
  };

  const headerTitle =
    viewMode === 'month'
      ? format(currentDate, 'yyyy 年 M 月', { locale: zhTW })
      : viewMode === 'week'
        ? `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'M/d')} – ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'M/d')}`
        : format(currentDate, 'yyyy/M/d (EEE)', { locale: zhTW });

  return (
    <div className="h-full flex overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        user={user}
        calendars={calendars}
        visibleCalendarIds={visibleCalendarIds}
        labels={activeLabels}
        allLabels={allVisibleLabels}
        hiddenLabelIds={hiddenLabelIds}
        upcomingInstances={upcomingInstances}
        desktopCollapsed={desktopSidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleDesktopCollapse={() => setDesktopSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleCalendarVisible={(calId) => {
          setVisibleCalendarIds((prev) => {
            const next = new Set(prev);
            if (next.has(calId)) {
              if (next.size <= 1) {
                showToast('至少需要勾選顯示 1 個日曆');
                return prev;
              }
              next.delete(calId);
              if (activeCalendarId === calId) {
                const firstRemaining = Array.from(next)[0] ?? null;
                setActiveCalendarId(firstRemaining);
              }
            } else {
              next.add(calId);
              setActiveCalendarId(calId);
            }
            return next;
          });
        }}
        onCreateCalendar={async (name, color) => {
          const id = await createCalendar(user, name, color);
          setActiveCalendarId(id);
          setVisibleCalendarIds((prev) => new Set([...prev, id]));
          showToast(`已建立共享日曆「${name}」`);
        }}
        onUpdateCalendar={async (calendarId, name, color) => {
          await updateCalendar(user, calendarId, name, color);
          showToast(`已更新日曆「${name}」`);
        }}
        onDeleteCalendar={async (cal) => {
          await deleteCalendar(user, cal);
          showToast(`已刪除共享日曆「${cal.name}」`);
        }}
        onJoinCalendar={async (code) => {
          const { calendar: cal, alreadyMember } = await joinCalendarByInviteCode(user, code);
          setActiveCalendarId(cal.id);
          setVisibleCalendarIds((prev) => new Set([...prev, cal.id]));
          showToast(
            alreadyMember
              ? `你已經是「${cal.name}」的成員了`
              : `已加入共享日曆「${cal.name}」`
          );
        }}
        onCreateLabel={async (name, color) => {
          if (!activeCalendarId) return;
          await createLabel(user, activeCalendarId, name, color);
        }}
        onUpdateLabel={async (labelId, name, color) => {
          if (!activeCalendarId) return;
          await updateLabel(user, activeCalendarId, labelId, name, color);
          showToast(`已更新分類「${name}」`);
        }}
        onDeleteLabel={async (labelId) => {
          if (!activeCalendarId) return;
          await deleteLabel(user, activeCalendarId, labelId);
          showToast('已刪除分類標籤');
        }}
        onToggleLabel={(labelId) => {
          setHiddenLabelIds((prev) => {
            const next = new Set(prev);
            if (next.has(labelId)) next.delete(labelId);
            else next.add(labelId);
            return next;
          });
        }}
        onSelectUpcoming={(inst) => {
          setCurrentDate(inst.start);
          setSelectedDate(inst.start);
          setActiveInstance(inst);
        }}
        onLogout={logoutUser}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Print-only title */}
        <div className="hidden print:block text-center font-bold text-lg py-2">
          {activeCalendar?.name} — {headerTitle}
        </div>

        {/* Top Toolbar (2 clean rows on iPhone/mobile, 1 spacious row on iPad/desktop) */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-300 dark:border-slate-700 px-3 sm:px-5 safe-top pb-2 md:py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2 shrink-0 no-print">
          {/* Row 1 (mobile) / Left section (iPad & desktop) */}
          <div className="flex items-center justify-between md:justify-start gap-1.5 sm:gap-2 min-w-0">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              {desktopSidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setDesktopSidebarCollapsed(false)}
                  title="展開左側欄"
                  className="hidden lg:inline-flex p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <PanelLeftOpen className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="開啟側邊選單"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Desktop/iPad Today + Prev/Next */}
              <button
                type="button"
                onClick={handleToday}
                className="hidden md:inline-flex px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                今天
              </button>

              <div className="hidden md:flex items-center">
                <button
                  type="button"
                  onClick={() => handleNavigate(-1)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="上一頁"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate(1)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="下一頁"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="min-w-0 relative">
                <button
                  type="button"
                  onClick={() => {
                    setPickerYear(currentDate.getFullYear());
                    setJumpDateInput(format(selectedDate, 'yyyy-MM-dd'));
                    setDatePickerOpen((o) => !o);
                  }}
                  title="點擊快速切換年份與月份"
                  className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base whitespace-nowrap">
                    {headerTitle}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      datePickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {datePickerOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setDatePickerOpen(false)}
                    />
                    <div className="absolute left-0 top-full mt-2 z-50 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3.5 space-y-3">
                      {/* Year switcher */}
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setPickerYear((y) => y - 1)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          aria-label="前一年"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                          {pickerYear} 年
                        </span>
                        <button
                          type="button"
                          onClick={() => setPickerYear((y) => y + 1)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          aria-label="後一年"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      {/* 12-month grid */}
                      <div className="grid grid-cols-4 gap-1.5">
                        {Array.from({ length: 12 }, (_, mIdx) => {
                          const isCurrent =
                            pickerYear === currentDate.getFullYear() &&
                            mIdx === currentDate.getMonth();
                          return (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() => {
                                const next = new Date(pickerYear, mIdx, 1);
                                setCurrentDate(next);
                                setSelectedDate(next);
                                setDatePickerOpen(false);
                              }}
                              className={`py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                isCurrent
                                  ? 'bg-emerald-500 text-white shadow-xs'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {mIdx + 1} 月
                            </button>
                          );
                        })}
                      </div>

                      {/* Exact date jump (supports manual typing + Enter or button) */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!jumpDateInput) return;
                          const [y, m, d] = jumpDateInput.split('-').map(Number);
                          if (!y || !m || !d) return;
                          const next = new Date(y, m - 1, d);
                          setCurrentDate(next);
                          setSelectedDate(next);
                          setDatePickerOpen(false);
                        }}
                        className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5"
                      >
                        <label className="block text-[11px] font-medium text-slate-400">
                          或手動輸入指定日期（按 Enter 跳轉）
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="date"
                            value={jumpDateInput}
                            onChange={(e) => setJumpDateInput(e.target.value)}
                            className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            跳轉
                          </button>
                        </div>
                      </form>
                    </div>
                  </>
                )}
              </div>

              <span className="hidden 2xl:inline-block ml-2 text-[11px] text-slate-400">
                提示：點兩下查看／編輯｜選取按 Del 刪除｜拖曳改期｜Ctrl+拖曳複製
              </span>
            </div>

            {/* Mobile-only right action icons on Row 1 */}
            <div className="flex md:hidden items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={openActivityDrawer}
                title="異動動態牆"
                className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadActivityCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadActivityCount > 9 ? '9+' : unreadActivityCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setKeepOpen(true)}
                title="備忘／待辦清單 (Keep)"
                className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <StickyNote className="w-4 h-4" />
                {uncheckedMemoCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {uncheckedMemoCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                title={darkMode ? '切換淺色模式' : '切換深色模式'}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="設定與工具"
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="搜尋行程"
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 2 (mobile: Today + Prev/Next on left, Month/Week/Day on right) | Right section (iPad & desktop) */}
          <div className="flex items-center justify-between md:justify-end gap-1.5 shrink-0">
            {/* Mobile-only Today + Prev/Next + Visible calendars pill */}
            <div className="flex md:hidden items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={handleToday}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
              >
                今天
              </button>
              <button
                type="button"
                onClick={() => handleNavigate(-1)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="上一頁"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNavigate(1)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="下一頁"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {(() => {
                const visibleCals = calendars.filter((c) => visibleCalendarIds.has(c.id));
                if (visibleCals.length === 0) return null;
                const names = visibleCals.map((c) => c.name).join('、');
                return (
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(true)}
                    title={`目前顯示：${names}（點擊切換）`}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 max-w-[140px] min-w-0 cursor-pointer transition"
                  >
                    <span className="flex items-center -space-x-1 shrink-0">
                      {visibleCals.slice(0, 3).map((cal) => (
                        <span
                          key={cal.id}
                          className="w-2 h-2 rounded-full ring-1 ring-white dark:ring-slate-800"
                          style={{ backgroundColor: cal.color }}
                        />
                      ))}
                    </span>
                    <span className="truncate">{names}</span>
                  </button>
                );
              })()}
            </div>

            {/* View Mode Segmented Control */}
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium shrink-0">
              {(['month', 'week', 'day'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    viewMode === m
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  {m === 'month' ? '月' : m === 'week' ? '週' : '日'}
                </button>
              ))}
            </div>

            {/* Hidden ICS file input (triggered from Settings modal) */}
            <input
              ref={icsInputRef}
              type="file"
              accept=".ics,text/calendar"
              onChange={handleImportIcs}
              className="hidden"
            />

            {/* iPad & Desktop action buttons */}
            <div className="hidden md:flex items-center gap-1 shrink-0">
              {healthMiniLabel && onOpenHealth && (
                <button
                  type="button"
                  onClick={onOpenHealth}
                  title="點擊前往 VitalPulse 健康監測"
                  className="hidden 2xl:inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer mr-1"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {healthMiniLabel}
                </button>
              )}
              <button
                type="button"
                onClick={openActivityDrawer}
                title="異動動態牆"
                className="relative inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">動態</span>
                {unreadActivityCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadActivityCount > 9 ? '9+' : unreadActivityCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setKeepOpen(true)}
                title="備忘／待辦清單 (Keep)"
                className="relative inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <StickyNote className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">備忘</span>
                {uncheckedMemoCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {uncheckedMemoCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                title="列印 / 匯出 PDF"
                className="inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">列印</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                title={darkMode ? '切換淺色模式' : '切換深色模式'}
                className="inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 shrink-0" />
                )}
                <span className="hidden xl:inline">{darkMode ? '淺色' : '深色'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="設定與工具（人事總處同步、邀請、匯入匯出）"
                className="inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">設定</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="搜尋行程"
                className="inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">搜尋</span>
              </button>

              <button
                type="button"
                onClick={() => openCreateModal(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-xs transition cursor-pointer ml-0.5"
              >
                <Plus className="w-4 h-4" />
                <span>新增行程</span>
              </button>
            </div>
          </div>
        </header>

        {/* Calendar Body */}
        <div className="flex-1 min-h-0">
          <CalendarViews
            key={dgpaVersion}
            viewMode={viewMode}
            currentDate={currentDate}
            selectedDate={selectedDate}
            instances={visibleInstances}
            labels={allVisibleLabels}
            printFestivalIcons={printFestivalIcons}
            onSelectDate={(day) => {
              setSelectedDate(day);
              if (viewMode === 'day') setCurrentDate(day);
            }}
            onSelectInstance={(inst) => setActiveInstance(inst)}
            onQuickCreate={(day) => openCreateModal(day)}
            onNavigate={handleNavigate}
            onMoveInstance={async (inst, targetDay, targetHour, isCopy = false) => {
              const targetCalId = inst.event.calendarId;
              const updated = computeRescheduledEvent(
                inst.event,
                inst.start,
                targetDay,
                targetHour
              );
              const dateLabel = format(targetDay, 'M/d');
              const timeLabel =
                typeof targetHour === 'number' && !inst.event.allDay
                  ? ` ${String(targetHour).padStart(2, '0')}:${String(new Date(updated.startAt).getMinutes()).padStart(2, '0')}`
                  : '';

              if (!isCopy && inst.isRecurring) {
                // Dragging a recurring instance moves ONLY that occurrence
                const occKey = format(inst.start, 'yyyy-MM-dd');
                const durationMs = Math.max(0, inst.end.getTime() - inst.start.getTime());
                const newStart = new Date(targetDay);
                if (inst.event.allDay) {
                  newStart.setHours(0, 0, 0, 0);
                } else if (typeof targetHour === 'number') {
                  newStart.setHours(targetHour, inst.start.getMinutes(), 0, 0);
                } else {
                  newStart.setHours(inst.start.getHours(), inst.start.getMinutes(), 0, 0);
                }
                const newEnd = new Date(newStart.getTime() + durationMs);

                await Promise.all([
                  addEventExdate(user, targetCalId, inst.event.id, occKey),
                  saveEvent(user, targetCalId, {
                    title: inst.event.title,
                    labelId: inst.event.labelId,
                    description: inst.event.description,
                    location: inst.event.location,
                    allDay: inst.event.allDay,
                    startAt: newStart.toISOString(),
                    endAt: newEnd.toISOString(),
                    rrule: null,
                  }),
                ]);
                void logActivity(user, targetCalId, {
                  type: 'event_updated',
                  targetId: inst.event.id,
                  targetTitle: inst.event.title,
                  targetDate: format(targetDay, 'yyyy-MM-dd'),
                  detail: `單次改期至 ${dateLabel}${timeLabel}`,
                });
                setSelectedDate(targetDay);
                showToast(`已僅將此次「${inst.event.title}」移至 ${dateLabel}${timeLabel}`);
                return;
              }

              const savedId = await saveEvent(
                user,
                targetCalId,
                {
                  title: inst.event.title,
                  labelId: inst.event.labelId,
                  description: inst.event.description,
                  location: inst.event.location,
                  allDay: inst.event.allDay,
                  ...updated,
                  rrule: isCopy ? null : updated.rrule,
                },
                isCopy ? undefined : inst.event.id
              );
              void logActivity(user, targetCalId, {
                type: isCopy ? 'event_created' : 'event_updated',
                targetId: savedId,
                targetTitle: inst.event.title,
                targetDate: format(targetDay, 'yyyy-MM-dd'),
                detail: isCopy ? `複製至 ${dateLabel}${timeLabel}` : `改期至 ${dateLabel}${timeLabel}`,
              });
              setSelectedDate(targetDay);
              showToast(
                isCopy
                  ? `已複製「${inst.event.title}」至 ${dateLabel}${timeLabel}`
                  : `已將「${inst.event.title}」移至 ${dateLabel}${timeLabel}`
              );
            }}
            onDeleteInstance={async (inst) => {
              if (inst.isRecurring) {
                const occKey = format(inst.start, 'yyyy-MM-dd');
                await addEventExdate(user, inst.event.calendarId, inst.event.id, occKey);
                void logActivity(user, inst.event.calendarId, {
                  type: 'event_deleted',
                  targetTitle: inst.event.title,
                  detail: `僅刪除 ${format(inst.start, 'M/d')} 單次重複行程`,
                });
                showToast(`已僅刪除 ${format(inst.start, 'M/d')} 的「${inst.event.title}」`);
              } else {
                await deleteEvent(user, inst.event.calendarId, inst.event.id);
                void logActivity(user, inst.event.calendarId, {
                  type: 'event_deleted',
                  targetTitle: inst.event.title,
                  detail: format(inst.start, 'M/d'),
                });
                showToast(`已刪除行程「${inst.event.title}」`);
              }
            }}
          />
        </div>

        {/* Mobile Floating Action Button (shown below md so iPhone always has it) */}
        <button
          type="button"
          onClick={() => openCreateModal(selectedDate)}
          aria-label="新增行程"
          className="md:hidden fixed right-5 bottom-6 z-30 w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white shadow-lg shadow-emerald-300 dark:shadow-emerald-950 flex items-center justify-center transition cursor-pointer no-print"
        >
          <Plus className="w-6 h-6" />
        </button>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium px-4 py-2.5 rounded-full shadow-lg no-print">
            {toast}
          </div>
        )}
      </main>

      {/* Activity Feed Drawer */}
      {activityOpen && (
        <ActivityDrawer
          activities={allActivities}
          calendars={calendars}
          onClose={() => setActivityOpen(false)}
          onJumpToActivity={(item) => {
            if (item.targetDate) {
              const [y, m, d] = item.targetDate.split('-').map(Number);
              if (y && m && d) {
                const target = new Date(y, m - 1, d);
                setCurrentDate(target);
                setSelectedDate(target);
              }
            }
            if (item.targetId) {
              const found = events.find((e) => e.id === item.targetId);
              if (found) {
                const start = new Date(found.startAt);
                const end = new Date(found.endAt);
                setActiveInstance({
                  instanceId: `${found.id}_${found.startAt}`,
                  event: found,
                  start,
                  end,
                  isRecurring: Boolean(found.rrule),
                });
              }
            }
            setActivityOpen(false);
          }}
          onClearAll={async () => {
            await clearActivities(user, Array.from(visibleCalendarIds));
            showToast('已清除動態紀錄');
          }}
        />
      )}

      {/* Keep Memos / Todos Drawer */}
      {keepOpen && activeCalendarId && (
        <KeepDrawer
          memos={memos}
          onClose={() => setKeepOpen(false)}
          onAddMemo={async (title, notes) => {
            await createMemo(user, activeCalendarId, title, notes);
            void logActivity(user, activeCalendarId, {
              type: 'memo_created',
              targetTitle: title.trim(),
              detail: notes.trim() || undefined,
            });
            showToast('已加入備忘清單');
          }}
          onToggleMemo={async (memoId, checked) => {
            const targetMemo = memos.find((m) => m.id === memoId);
            await toggleMemo(user, activeCalendarId, memoId, checked);
            if (targetMemo) {
              void logActivity(user, activeCalendarId, {
                type: 'memo_toggled',
                targetTitle: targetMemo.title,
                detail: checked ? '標記為已完成' : '恢復為未完成',
              });
            }
          }}
          onDeleteMemo={async (memoId) => {
            await deleteMemo(user, activeCalendarId, memoId);
          }}
          onConvertToEvent={(memo) => {
            setKeepOpen(false);
            openCreateModal(selectedDate, {
              title: memo.title,
              description: memo.notes,
            });
          }}
        />
      )}

      {/* Event Detail + TimeTree-style Comments Drawer */}
      {activeInstance && (
        <EventDetailDrawer
          user={user}
          instance={activeInstance}
          label={allVisibleLabels.find((l) => l.id === activeInstance.event.labelId)}
          onClose={() => setActiveInstance(null)}
          onEdit={() => {
            setEditingEvent(activeInstance.event);
            setEditingOccurrenceStart(activeInstance.isRecurring ? activeInstance.start : null);
            setModalPrefill({ title: '', description: '' });
            setModalInitialDate(activeInstance.start);
            setModalOpen(true);
          }}
          onDelete={async (scope) => {
            if (scope === 'single' && activeInstance.isRecurring) {
              const occKey = format(activeInstance.start, 'yyyy-MM-dd');
              await addEventExdate(
                user,
                activeInstance.event.calendarId,
                activeInstance.event.id,
                occKey
              );
              void logActivity(user, activeInstance.event.calendarId, {
                type: 'event_deleted',
                targetTitle: activeInstance.event.title,
                detail: `僅刪除 ${format(activeInstance.start, 'M/d')} 單次重複行程`,
              });
              showToast(`已僅刪除 ${format(activeInstance.start, 'M/d')} 的行程`);
            } else {
              await deleteEvent(user, activeInstance.event.calendarId, activeInstance.event.id);
              void logActivity(user, activeInstance.event.calendarId, {
                type: 'event_deleted',
                targetTitle: activeInstance.event.title,
                detail: activeInstance.isRecurring
                  ? '刪除全部重複行程'
                  : format(activeInstance.start, 'M/d'),
              });
              showToast('已刪除行程');
            }
          }}
        />
      )}

      {/* Create / Edit Event Modal */}
      {modalOpen && activeCalendarId && (
        <EventModal
          calendars={calendars}
          initialCalendarId={activeCalendarId}
          labelsByCal={labelsByCal}
          initialDate={modalInitialDate}
          editingEvent={editingEvent}
          editingOccurrenceStart={editingOccurrenceStart}
          prefillTitle={modalPrefill.title}
          prefillDescription={modalPrefill.description}
          onClose={() => {
            setModalOpen(false);
            setEditingEvent(null);
            setEditingOccurrenceStart(null);
          }}
          onSave={async (targetCalId, data, existingId, editScope = 'all') => {
            const startObj = new Date(data.startAt);
            const dateKey = format(startObj, 'yyyy-MM-dd');
            const detailStr = data.allDay
              ? `${format(startObj, 'M/d')} 全天`
              : format(startObj, 'M/d HH:mm');

            if (existingId && editingEvent && editScope === 'single' && editingOccurrenceStart) {
              const occKey = format(editingOccurrenceStart, 'yyyy-MM-dd');
              const [, newId] = await Promise.all([
                addEventExdate(user, editingEvent.calendarId, existingId, occKey),
                saveEvent(user, targetCalId, { ...data, rrule: null }),
              ]);
              void logActivity(user, targetCalId, {
                type: 'event_updated',
                targetId: newId,
                targetTitle: data.title,
                targetDate: dateKey,
                detail: `僅修改單次（${detailStr}）`,
              });
              setActiveInstance(null);
              showToast(`已僅修改此次行程（${format(startObj, 'M/d')}）`);
            } else if (existingId && editingEvent && editingEvent.calendarId !== targetCalId) {
              // Move event to the newly selected calendar
              const newId = await saveEvent(user, targetCalId, data);
              await deleteEvent(user, editingEvent.calendarId, existingId);
              const destName = calendars.find((c) => c.id === targetCalId)?.name ?? '目標日曆';
              void logActivity(user, targetCalId, {
                type: 'event_updated',
                targetId: newId,
                targetTitle: data.title,
                targetDate: dateKey,
                detail: `移至「${destName}」（${detailStr}）`,
              });
              setActiveInstance(null);
              showToast(`已將「${data.title}」移至「${destName}」`);
            } else {
              const savedId = await saveEvent(user, targetCalId, data, existingId);
              void logActivity(user, targetCalId, {
                type: existingId ? 'event_updated' : 'event_created',
                targetId: savedId,
                targetTitle: data.title,
                targetDate: dateKey,
                detail: detailStr,
              });
              showToast(existingId ? '已更新行程' : '已新增行程');
            }
          }}
        />
      )}

      {/* Settings & Tools Modal */}
      {settingsOpen && (
        <SettingsModal
          user={user}
          calendars={calendars}
          activeCalendar={activeCalendar}
          theme={appTheme}
          dgpaYear={viewedYear}
          dgpaSyncedAt={dgpaSyncMeta.syncedAt}
          dgpaSyncing={dgpaSyncing}
          dgpaAutoSync={dgpaAutoSync}
          printFestivalIcons={printFestivalIcons}
          pushStatus={pushStatus}
          pushBusy={pushBusy}
          onClose={() => setSettingsOpen(false)}
          onSelectCalendar={(calId) => setActiveCalendarId(calId)}
          onSelectTheme={(nextTheme) => {
            setAppTheme(nextTheme);
          }}
          onSyncDgpa={handleManualDgpaSync}
          onToggleDgpaAutoSync={(enabled) => {
            setDgpaAutoSync(enabled);
            setDgpaAutoSyncEnabled(enabled);
            showToast(enabled ? '已開啟人事總處自動同步' : '已關閉自動同步（仍可手動同步）');
          }}
          onTogglePrintFestivalIcons={(enabled) => {
            setPrintFestivalIcons(enabled);
            localStorage.setItem('treecal_print_icons', String(enabled));
          }}
          onEnablePush={async () => {
            setPushBusy(true);
            try {
              await enablePushNotifications(user);
              setPushStatus(getPushStatus());
              showToast('已開啟此裝置的推播通知！');
            } catch (err) {
              setPushStatus(getPushStatus());
              showToast(err instanceof Error ? err.message : '開啟推播失敗');
            } finally {
              setPushBusy(false);
            }
          }}
          onDisablePush={async () => {
            setPushBusy(true);
            try {
              await disablePushNotifications(user);
              setPushStatus(getPushStatus());
              showToast('已停用此裝置推播通知');
            } finally {
              setPushBusy(false);
            }
          }}
          onTestPush={async () => {
            setPushBusy(true);
            try {
              await sendLocalTestNotification();
              showToast('已發送測試通知');
            } catch (err) {
              showToast(err instanceof Error ? err.message : '測試通知發送失敗');
            } finally {
              setPushBusy(false);
            }
          }}
          onRegenerateInvite={async () => {
            if (!activeCalendar) return;
            await regenerateInviteCode(user, activeCalendar);
            showToast('已重設邀請碼，舊連結已失效');
          }}
          onRemoveMember={async (targetUid, displayName) => {
            if (!activeCalendar) return;
            await removeCalendarMember(user, activeCalendar, targetUid);
            showToast(
              targetUid === user.uid
                ? `已退出共享日曆「${activeCalendar.name}」`
                : `已移除成員「${displayName}」`
            );
          }}
          onImportIcs={() => icsInputRef.current?.click()}
          onExportIcs={handleExportIcs}
        />
      )}

      {/* Search Modal */}
      {searchOpen && (
        <SearchModal
          events={events}
          labels={allVisibleLabels}
          onClose={() => setSearchOpen(false)}
          onSelectEvent={(ev) => {
            const start = new Date(ev.startAt);
            const end = new Date(ev.endAt);
            setCurrentDate(start);
            setSelectedDate(start);
            setActiveInstance({
              instanceId: `${ev.id}_${ev.startAt}`,
              event: ev,
              start,
              end,
              isRecurring: Boolean(ev.rrule),
            });
          }}
        />
      )}
    </div>
  );
}

export default TreeCalApp;
