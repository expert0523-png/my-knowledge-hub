import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react';
import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { MapPin, Plus, Repeat, X } from 'lucide-react';
import { getDayMeta } from '../lib/taiwanCalendar';
import type { CalendarLabel, EventInstance, ViewMode } from '../types/calendar';

interface CalendarViewsProps {
  viewMode: ViewMode;
  currentDate: Date;
  selectedDate: Date;
  instances: EventInstance[];
  labels: CalendarLabel[];
  printFestivalIcons: boolean;
  onSelectDate: (date: Date) => void;
  onSelectInstance: (instance: EventInstance) => void;
  onQuickCreate: (date: Date) => void;
  onNavigate: (dir: -1 | 1) => void;
  onMoveInstance: (
    instance: EventInstance,
    targetDay: Date,
    targetHour?: number,
    isCopy?: boolean
  ) => void;
  onDeleteInstance: (instance: EventInstance) => Promise<void>;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function overlapsDay(inst: EventInstance, day: Date): boolean {
  const ds = startOfDay(day);
  const de = endOfDay(day);
  return inst.end >= ds && inst.start <= de;
}

function getMultiDayBadge(inst: EventInstance, day: Date): string | null {
  const startDay = startOfDay(inst.start);
  const endDay = startOfDay(inst.end);
  const totalDays = differenceInCalendarDays(endDay, startDay) + 1;
  if (totalDays <= 1) return null;
  const currentIdx = differenceInCalendarDays(startOfDay(day), startDay) + 1;
  if (currentIdx < 1 || currentIdx > totalDays) return null;
  return `${currentIdx}/${totalDays}`;
}

function getLabelColor(labels: CalendarLabel[], labelId: string): string {
  return labels.find((l) => l.id === labelId)?.color ?? '#10b981';
}

function getLabelName(labels: CalendarLabel[], labelId: string): string {
  return labels.find((l) => l.id === labelId)?.name ?? '行程';
}

const DARK_TEXT_BY_HEX: Record<string, string> = {
  '#10b981': '#065f46', // Emerald -> deep green
  '#3b82f6': '#1e40af', // Blue -> deep blue
  '#f59e0b': '#92400e', // Amber -> deep brown-amber
  '#f43f5e': '#9f1239', // Rose -> deep rose
  '#8b5cf6': '#5b21b6', // Violet -> deep purple
  '#06b6d4': '#155e75', // Cyan -> deep teal
  '#ec4899': '#9d174d', // Pink -> deep pink
  '#64748b': '#334155', // Slate -> deep slate
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getSoftPillStyle(hex: string): CSSProperties {
  const key = hex.toLowerCase();
  return {
    '--ev-accent': hex,
    '--ev-bg-light': hexToRgba(hex, 0.14),
    '--ev-bg-dark': hexToRgba(hex, 0.28),
    '--ev-fg-light': DARK_TEXT_BY_HEX[key] ?? '#1e293b',
  } as CSSProperties;
}

export function CalendarViews({
  viewMode,
  currentDate,
  selectedDate,
  instances,
  labels,
  printFestivalIcons,
  onSelectDate,
  onSelectInstance,
  onQuickCreate,
  onNavigate,
  onMoveInstance,
  onDeleteInstance,
}: CalendarViewsProps) {
  const [draggingInstance, setDraggingInstance] = useState<EventInstance | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [focusedInstanceId, setFocusedInstanceId] = useState<string | null>(null);
  const [expandedDay, setExpandedDay] = useState<Date | null>(null);

  // Desktop mouse-wheel / trackpad month switching (with anti-inertia cooldown)
  const wheelCooldownRef = useRef(0);
  const wheelAccumRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);

  // Mobile horizontal swipe month switching
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const handleMonthWheel = (e: WheelEvent<HTMLDivElement>) => {
    // Only on desktop (lg: >= 1024px) where month grid fills viewport without page scroll
    if (window.innerWidth < 1024) return;
    if (expandedDay || e.ctrlKey || e.metaKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

    const now = Date.now();
    if (now - wheelCooldownRef.current < 380) return;

    wheelAccumRef.current += e.deltaY;
    if (wheelResetTimerRef.current) window.clearTimeout(wheelResetTimerRef.current);
    wheelResetTimerRef.current = window.setTimeout(() => {
      wheelAccumRef.current = 0;
    }, 160);

    if (Math.abs(wheelAccumRef.current) >= 28) {
      const dir: -1 | 1 = wheelAccumRef.current > 0 ? 1 : -1;
      wheelCooldownRef.current = now;
      wheelAccumRef.current = 0;
      onNavigate(dir);
    }
  };

  const handleMonthTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (expandedDay || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const handleMonthTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || expandedDay || e.changedTouches.length !== 1) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const dt = Date.now() - start.time;

    // Trigger only on deliberate horizontal swipe so vertical scrolling is untouched
    if (dt < 600 && Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onNavigate(dx < 0 ? 1 : -1);
    }
  };

  useEffect(() => {
    if (!expandedDay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setExpandedDay(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [expandedDay]);

  // Press Delete on a highlighted event to confirm & delete it
  useEffect(() => {
    if (!focusedInstanceId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const target = instances.find((i) => i.instanceId === focusedInstanceId);
      if (!target) return;
      e.preventDefault();
      if (window.confirm(`確定要刪除行程「${target.event.title}」嗎？`)) {
        setFocusedInstanceId(null);
        void onDeleteInstance(target);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusedInstanceId, instances, onDeleteInstance]);

  const handleDragStart = (e: DragEvent, inst: EventInstance) => {
    setDraggingInstance(inst);
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/plain', inst.instanceId);
  };

  const handleDragEnd = () => {
    setDraggingInstance(null);
    setDropTargetKey(null);
  };

  const handleDropOnTarget = (e: DragEvent, targetDay: Date, targetHour?: number) => {
    e.preventDefault();
    setDropTargetKey(null);
    if (!draggingInstance) return;
    const inst = draggingInstance;
    const isCopy = e.ctrlKey || e.metaKey;
    setDraggingInstance(null);
    onMoveInstance(inst, targetDay, targetHour, isCopy);
  };

  if (viewMode === 'month') {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
    const selectedDayEvents = instances.filter((inst) => overlapsDay(inst, selectedDate));
    const selectedMeta = getDayMeta(selectedDate);

    return (
      <div className="flex flex-col h-full overflow-hidden">
        {/* Weekday header (Mon - Sun) */}
        <div className="grid grid-cols-7 border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0">
          {WEEKDAYS.map((day, idx) => (
            <div
              key={day}
              className={`py-2 text-center text-sm font-bold ${
                idx === 6
                  ? 'text-rose-500 dark:text-rose-400'
                  : idx === 5
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              週{day}
            </div>
          ))}
        </div>

        {/* Desktop: full-height month grid | Mobile: compact top grid + bottom TimeTree agenda */}
        <div className="flex-1 flex flex-col lg:block overflow-hidden">
          <div
            onWheel={handleMonthWheel}
            onTouchStart={handleMonthTouchStart}
            onTouchEnd={handleMonthTouchEnd}
            className="cal-month-grid grid grid-cols-7 auto-rows-fr lg:h-full bg-slate-300 dark:bg-slate-700 gap-px shrink-0 lg:shrink"
          >
            {days.map((day) => {
              const inMonth = isSameMonth(day, currentDate);
              const today = isToday(day);
              const selected = isSameDay(day, selectedDate);
              const dayInstances = instances.filter((inst) => overlapsDay(inst, day));
              const dayKey = day.toISOString();
              const isDropHover = dropTargetKey === dayKey;
              const meta = getDayMeta(day);

              return (
                <div
                  key={dayKey}
                  onClick={() => {
                    setFocusedInstanceId(null);
                    onSelectDate(day);
                  }}
                  onDoubleClick={() => onQuickCreate(day)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = e.ctrlKey || e.metaKey ? 'copy' : 'move';
                    if (dropTargetKey !== dayKey) setDropTargetKey(dayKey);
                  }}
                  onDragLeave={() => {
                    if (dropTargetKey === dayKey) setDropTargetKey(null);
                  }}
                  onDrop={(e) => handleDropOnTarget(e, day)}
                  className={`relative p-1 sm:p-1.5 min-h-[58px] lg:min-h-0 overflow-hidden flex flex-col cursor-pointer transition ${
                    isDropHover
                      ? 'ring-2 ring-inset ring-emerald-500 bg-emerald-100/70 dark:bg-emerald-900/40'
                      : today
                        ? 'bg-amber-50/90 dark:bg-amber-950/35 ring-2 ring-inset ring-amber-300/80 dark:ring-amber-600/60'
                        : !inMonth
                          ? meta.isHoliday
                            ? 'bg-rose-50/40 dark:bg-rose-950/15 text-slate-400 dark:text-slate-600'
                            : 'bg-slate-50/70 dark:bg-slate-900/60 text-slate-400 dark:text-slate-600'
                          : meta.isHoliday
                            ? 'bg-rose-50/85 dark:bg-rose-950/30 hover:bg-rose-100/60 dark:hover:bg-rose-950/45'
                            : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  } ${selected && !isDropHover ? 'ring-2 ring-inset ring-emerald-500' : ''}`}
                >
                  <div className="flex items-start justify-between gap-1.5 mb-0.5 xl:mb-1 shrink-0">
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 xl:w-7 xl:h-7 text-xs xl:text-sm rounded-full font-semibold shrink-0 ${
                          today
                            ? 'bg-emerald-500 text-white font-bold'
                            : meta.isHoliday
                              ? inMonth
                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                : 'text-rose-300 dark:text-rose-800'
                              : inMonth
                                ? 'text-slate-800 dark:text-slate-100'
                                : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                      {meta.lunarLabel && (
                        <span
                          className={`hidden sm:inline print:inline text-[11px] whitespace-nowrap ${
                            meta.isSolarTerm
                              ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                              : meta.isLunarMonthFirst
                                ? 'text-rose-500 dark:text-rose-400 font-semibold'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {meta.lunarLabel}
                        </span>
                      )}
                    </div>

                    {meta.isMakeupWorkday && inMonth && (
                      <span className="hidden lg:inline print:inline text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-right leading-tight">
                        {meta.holidayName || '補班'}
                      </span>
                    )}
                    {meta.isHoliday && inMonth && (
                      <span
                        style={{ textWrap: 'balance' }}
                        className="hidden lg:inline print:inline text-[11px] pt-1 font-semibold text-rose-500 dark:text-rose-400 text-right leading-tight whitespace-pre-line min-w-0"
                      >
                        {(meta.holidayName ?? '假日').replace(
                          '臺灣光復暨金門古寧頭大捷紀念日',
                          '臺灣光復暨金門古寧頭\n大捷紀念日'
                        )}
                      </span>
                    )}
                    {dayInstances.length > 0 && (
                      <span className="lg:hidden print:hidden text-[11px] text-slate-400 font-medium pt-1">
                        {dayInstances.length}
                      </span>
                    )}
                  </div>

                  {/* Mobile compact color bars */}
                  <div className="flex lg:hidden print:hidden flex-wrap gap-1 px-0.5">
                    {dayInstances.slice(0, 4).map((inst) => (
                      <span
                        key={inst.instanceId}
                        className="h-1.5 w-3 rounded-full"
                        style={{ backgroundColor: getLabelColor(labels, inst.event.labelId) }}
                      />
                    ))}
                    {dayInstances.length > 4 && (
                      <span className="text-[9px] text-slate-400 leading-none">+</span>
                    )}
                  </div>

                  {/* Desktop event pills (above watermark festival icon; prints ALL events inside cell) */}
                  <div className="relative z-10 hidden lg:flex print:flex flex-col gap-0.5 xl:gap-1 p-0.5 flex-1 min-h-0 overflow-hidden">
                    {dayInstances.map((inst, idx) => {
                      const color = getLabelColor(labels, inst.event.labelId);
                      const multiBadge = getMultiDayBadge(inst, day);
                      // When 4+ events exist, show 2 pills on iPad (lg) and 3 pills on desktop (xl) so the overflow button never clips
                      const overflowHiddenOnScreen =
                        idx >= 3
                          ? 'hidden print:flex'
                          : idx === 2 && dayInstances.length > 3
                            ? 'hidden xl:flex print:flex'
                            : 'flex';
                      return (
                        <button
                          key={inst.instanceId}
                          type="button"
                          draggable
                          title="點兩下查看／編輯｜拖曳改期｜按住 Ctrl 拖曳可複製"
                          onDragStart={(e) => handleDragStart(e, inst)}
                          onDragEnd={handleDragEnd}
                          onClick={(e) => {
                            e.stopPropagation();
                            setFocusedInstanceId(inst.instanceId);
                            onSelectDate(day);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            onSelectInstance(inst);
                          }}
                          className={`event-soft-pill ${overflowHiddenOnScreen} w-full text-left px-1.5 py-0.5 xl:py-1 print:px-1 print:py-0.5 rounded-md text-[11px] xl:text-xs leading-tight print:text-[10px] font-medium truncate items-center gap-1 hover:brightness-95 transition cursor-grab active:cursor-grabbing shrink-0 ${
                            draggingInstance?.instanceId === inst.instanceId ? 'opacity-50' : ''
                          } ${
                            focusedInstanceId === inst.instanceId
                              ? 'relative z-10 ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 shadow-md font-bold'
                              : ''
                          }`}
                          style={getSoftPillStyle(color)}
                        >
                          {multiBadge && (
                            <span
                              className="px-1 rounded text-[10px] print:text-[9px] font-bold text-white shrink-0"
                              style={{ backgroundColor: color }}
                            >
                              {multiBadge}
                            </span>
                          )}
                          {!inst.event.allDay && (
                            <span className="opacity-80 font-semibold shrink-0">
                              {format(inst.start, 'HH:mm')}
                            </span>
                          )}
                          <span className="truncate">{inst.event.title}</span>
                          {inst.isRecurring && <Repeat className="w-3 h-3 shrink-0 opacity-75" />}
                        </button>
                      );
                    })}
                    {dayInstances.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedDay(day);
                        }}
                        className="print:hidden w-full text-left text-[11px] xl:text-xs text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 px-1.5 py-0.5 rounded font-semibold transition cursor-pointer whitespace-nowrap truncate shrink-0"
                      >
                        <span className="xl:hidden">還有 {dayInstances.length - 2} 筆…</span>
                        <span className="hidden xl:inline">還有 {dayInstances.length - 3} 筆…（點此展開）</span>
                      </button>
                    )}
                  </div>

                  {/* Festival / Holiday animated corner icon (sits gently behind events) */}
                  {meta.holidayIcon && inMonth && (
                    <span
                      title={meta.holidayName ?? meta.lunarLabel}
                      className={`festival-icon-anim hidden lg:block ${
                        printFestivalIcons ? 'print:block' : 'print:hidden'
                      } absolute right-2 bottom-1 z-0 text-6xl leading-none opacity-30 pointer-events-none select-none`}
                    >
                      {meta.holidayIcon}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Mobile TimeTree-style bottom agenda list for selected day */}
          <div className="lg:hidden flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 p-3 pb-20 no-print">
            <div className="flex items-center justify-between mb-2.5">
              <div>
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {format(selectedDate, 'M 月 d 日 (EEEE)', { locale: zhTW })}
                </h2>
                <p className="text-[11px] text-slate-400">
                  農曆 {selectedMeta.lunarLabel}
                  {selectedMeta.holidayName ? ` · ${selectedMeta.holidayName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onQuickCreate(selectedDate)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                新增
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                這一天還沒有安排行程，點右上角「新增」吧！
              </div>
            ) : (
              <div className="space-y-2">
                {selectedDayEvents.map((inst) => {
                  const color = getLabelColor(labels, inst.event.labelId);
                  const multiBadge = getMultiDayBadge(inst, selectedDate);
                  return (
                    <button
                      key={inst.instanceId}
                      type="button"
                      onClick={() => onSelectInstance(inst)}
                      className="w-full text-left bg-white dark:bg-slate-900 rounded-2xl p-3 shadow-xs border border-slate-100 dark:border-slate-800 flex items-start gap-3 active:scale-[0.99] transition cursor-pointer"
                    >
                      <div
                        className="w-1.5 self-stretch rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                            {multiBadge && (
                              <span
                                className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white shrink-0"
                                style={{ backgroundColor: color }}
                              >
                                {multiBadge}
                              </span>
                            )}
                            <span className="truncate">{inst.event.title}</span>
                          </span>
                          <span
                            className="text-[10px] font-medium px-2 py-0.5 rounded-full text-white shrink-0"
                            style={{ backgroundColor: color }}
                          >
                            {getLabelName(labels, inst.event.labelId)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          <span>
                            {inst.event.allDay
                              ? '全天'
                              : `${format(inst.start, 'HH:mm')} – ${format(inst.end, 'HH:mm')}`}
                          </span>
                          {inst.isRecurring && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                              <Repeat className="w-3 h-3" /> 重複
                            </span>
                          )}
                        </div>
                        {inst.event.location && (
                          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {inst.event.location}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Desktop "More Events" Day Popover Modal */}
        {expandedDay && (() => {
          const dayMeta = getDayMeta(expandedDay);
          const allForDay = instances.filter((inst) => overlapsDay(inst, expandedDay));
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4 no-print"
              onClick={(e) => {
                if (e.target === e.currentTarget) setExpandedDay(null);
              }}
            >
              <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base">
                      {format(expandedDay, 'yyyy 年 M 月 d 日 (EEEE)', { locale: zhTW })}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      農曆 {dayMeta.lunarLabel}
                      {dayMeta.holidayName ? ` · ${dayMeta.holidayName}` : ''}（共 {allForDay.length} 筆）
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const target = expandedDay;
                        setExpandedDay(null);
                        onQuickCreate(target);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedDay(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="overflow-y-auto p-4 space-y-2">
                  {allForDay.map((inst) => {
                    const color = getLabelColor(labels, inst.event.labelId);
                    const multiBadge = getMultiDayBadge(inst, expandedDay);
                    return (
                      <button
                        key={inst.instanceId}
                        type="button"
                        onClick={() => {
                          setExpandedDay(null);
                          onSelectInstance(inst);
                        }}
                        className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-start gap-3 transition cursor-pointer"
                      >
                        <div
                          className="w-1.5 self-stretch rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm truncate flex items-center gap-1.5">
                              {multiBadge && (
                                <span
                                  className="text-[11px] font-bold px-1.5 py-0.5 rounded text-white shrink-0"
                                  style={{ backgroundColor: color }}
                                >
                                  {multiBadge}
                                </span>
                              )}
                              <span className="truncate">{inst.event.title}</span>
                            </span>
                            <span
                              className="text-[11px] font-medium px-2 py-0.5 rounded-full text-white shrink-0"
                              style={{ backgroundColor: color }}
                            >
                              {getLabelName(labels, inst.event.labelId)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
                            <span>
                              {inst.event.allDay
                                ? '全天'
                                : `${format(inst.start, 'HH:mm')} – ${format(inst.end, 'HH:mm')}`}
                            </span>
                            {inst.isRecurring && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                                <Repeat className="w-3 h-3" /> 重複
                              </span>
                            )}
                          </div>
                          {inst.event.location && (
                            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {inst.event.location}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  if (viewMode === 'week') {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

    return (
      <div className="flex flex-col h-full overflow-hidden bg-white dark:bg-slate-900">
        <div className="overflow-x-auto flex-1">
          <div className="min-w-[680px] h-full flex flex-col">
            {/* Header row */}
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-300 dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div className="p-2 text-[11px] text-slate-400 text-center flex items-center justify-center">時間</div>
              {weekDays.map((day) => {
                const today = isToday(day);
                const dow = day.getDay();
                const meta = getDayMeta(day);
                return (
                  <div
                    key={day.toISOString()}
                    onClick={() => onSelectDate(day)}
                    className={`p-2 text-center border-l border-slate-200 dark:border-slate-700 min-w-0 overflow-hidden cursor-pointer ${
                      today
                        ? 'bg-amber-50/80 dark:bg-amber-950/35'
                        : meta.isHoliday
                          ? 'bg-rose-50/80 dark:bg-rose-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-medium ${
                        meta.isMakeupWorkday
                          ? 'text-amber-700 dark:text-amber-300 font-semibold'
                          : meta.isHoliday
                            ? 'text-rose-500 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      週{WEEKDAYS[(dow + 6) % 7]}
                      {meta.isMakeupWorkday
                        ? ` · ${meta.holidayName || '補班'}`
                        : meta.holidayName
                          ? ` · ${meta.holidayName}`
                          : ''}
                    </div>
                    <div
                      className={`mx-auto mt-0.5 w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold ${
                        today
                          ? 'bg-emerald-500 text-white'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {format(day, 'd')}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* All-day row */}
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40">
              <div className="p-1.5 text-[11px] text-slate-400 text-center flex items-center justify-center">全天</div>
              {weekDays.map((day) => {
                const allDayEvents = instances.filter(
                  (inst) => inst.event.allDay && overlapsDay(inst, day)
                );
                return (
                  <div
                    key={day.toISOString()}
                    className="p-1 border-l border-slate-200 dark:border-slate-700 space-y-1 min-h-[34px] min-w-0 overflow-hidden"
                  >
                    {allDayEvents.map((inst) => {
                      const color = getLabelColor(labels, inst.event.labelId);
                      const multiBadge = getMultiDayBadge(inst, day);
                      return (
                        <button
                          key={inst.instanceId}
                          type="button"
                          title="點兩下查看／編輯"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFocusedInstanceId(inst.instanceId);
                            onSelectDate(day);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            onSelectInstance(inst);
                          }}
                          className={`event-soft-pill w-full text-left px-1.5 py-0.5 rounded text-[11px] font-medium truncate flex items-center gap-1 cursor-pointer ${
                            focusedInstanceId === inst.instanceId
                              ? 'relative z-10 ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 shadow-md font-bold'
                              : ''
                          }`}
                          style={getSoftPillStyle(color)}
                        >
                          {multiBadge && (
                            <span
                              className="px-1 rounded text-[10px] font-bold text-white shrink-0"
                              style={{ backgroundColor: color }}
                            >
                              {multiBadge}
                            </span>
                          )}
                          <span className="truncate">{inst.event.title}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Hourly grid */}
            <div className="flex-1 overflow-y-auto">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-200 dark:border-slate-800 min-h-[48px]"
                >
                  <div className="pr-2 pt-1 text-right text-[11px] text-slate-400">
                    {String(hour).padStart(2, '0')}:00
                  </div>
                  {weekDays.map((day) => {
                    const slotEvents = instances.filter(
                      (inst) =>
                        !inst.event.allDay &&
                        isSameDay(inst.start, day) &&
                        inst.start.getHours() === hour
                    );
                    const slotKey = `w_${day.toISOString()}_${hour}`;
                    const isSlotHover = dropTargetKey === slotKey;
                    const meta = getDayMeta(day);
                    return (
                      <div
                        key={day.toISOString()}
                        onClick={() => {
                          const target = new Date(day);
                          target.setHours(hour, 0, 0, 0);
                          onQuickCreate(target);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = e.ctrlKey || e.metaKey ? 'copy' : 'move';
                          if (dropTargetKey !== slotKey) setDropTargetKey(slotKey);
                        }}
                        onDragLeave={() => {
                          if (dropTargetKey === slotKey) setDropTargetKey(null);
                        }}
                        onDrop={(e) => handleDropOnTarget(e, day, hour)}
                        className={`border-l border-slate-200 dark:border-slate-800 p-0.5 space-y-1 min-w-0 overflow-hidden cursor-pointer transition ${
                          isSlotHover
                            ? 'bg-emerald-100/70 dark:bg-emerald-900/40 ring-1 ring-inset ring-emerald-400'
                            : meta.isHoliday
                              ? 'bg-rose-50/45 dark:bg-rose-950/20 hover:bg-rose-100/40'
                              : 'hover:bg-emerald-50/30 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        {slotEvents.map((inst) => {
                          const color = getLabelColor(labels, inst.event.labelId);
                          return (
                            <button
                              key={inst.instanceId}
                              type="button"
                              draggable
                              title="點兩下查看／編輯｜拖曳改期｜按住 Ctrl 拖曳可複製"
                              onDragStart={(e) => handleDragStart(e, inst)}
                              onDragEnd={handleDragEnd}
                              onClick={(e) => {
                                e.stopPropagation();
                                setFocusedInstanceId(inst.instanceId);
                                onSelectDate(day);
                              }}
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                onSelectInstance(inst);
                              }}
                              className={`event-soft-pill w-full text-left px-1.5 py-1 rounded-md text-[11px] font-medium truncate cursor-grab active:cursor-grabbing ${
                                draggingInstance?.instanceId === inst.instanceId ? 'opacity-50' : ''
                              } ${
                                focusedInstanceId === inst.instanceId
                                  ? 'relative z-10 ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 shadow-md font-bold'
                                  : ''
                              }`}
                              style={getSoftPillStyle(color)}
                            >
                              {format(inst.start, 'HH:mm')} {inst.event.title}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Desktop "More Events" Day Popover Modal */}
        {expandedDay && (() => {
          const dayMeta = getDayMeta(expandedDay);
          const allForDay = instances.filter((inst) => overlapsDay(inst, expandedDay));
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4 no-print"
              onClick={(e) => {
                if (e.target === e.currentTarget) setExpandedDay(null);
              }}
            >
              <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base">
                      {format(expandedDay, 'yyyy 年 M 月 d 日 (EEEE)', { locale: zhTW })}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      農曆 {dayMeta.lunarLabel}
                      {dayMeta.holidayName ? ` · ${dayMeta.holidayName}` : ''}（共 {allForDay.length} 筆）
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const target = expandedDay;
                        setExpandedDay(null);
                        onQuickCreate(target);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedDay(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="overflow-y-auto p-4 space-y-2">
                  {allForDay.map((inst) => {
                    const color = getLabelColor(labels, inst.event.labelId);
                    const multiBadge = getMultiDayBadge(inst, expandedDay);
                    return (
                      <button
                        key={inst.instanceId}
                        type="button"
                        onClick={() => {
                          setExpandedDay(null);
                          onSelectInstance(inst);
                        }}
                        className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-start gap-3 transition cursor-pointer"
                      >
                        <div
                          className="w-1.5 self-stretch rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm truncate flex items-center gap-1.5">
                              {multiBadge && (
                                <span
                                  className="text-[11px] font-bold px-1.5 py-0.5 rounded text-white shrink-0"
                                  style={{ backgroundColor: color }}
                                >
                                  {multiBadge}
                                </span>
                              )}
                              <span className="truncate">{inst.event.title}</span>
                            </span>
                            <span
                              className="text-[11px] font-medium px-2 py-0.5 rounded-full text-white shrink-0"
                              style={{ backgroundColor: color }}
                            >
                              {getLabelName(labels, inst.event.labelId)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
                            <span>
                              {inst.event.allDay
                                ? '全天'
                                : `${format(inst.start, 'HH:mm')} – ${format(inst.end, 'HH:mm')}`}
                            </span>
                            {inst.isRecurring && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                                <Repeat className="w-3 h-3" /> 重複
                              </span>
                            )}
                          </div>
                          {inst.event.location && (
                            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {inst.event.location}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  // DayView
  const dayAllDay = instances.filter(
    (inst) => inst.event.allDay && overlapsDay(inst, currentDate)
  );
  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 overflow-hidden">
      {dayAllDay.length > 0 && (
        <div className="p-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex flex-wrap gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 self-center mr-1">
            全天：
          </span>
          {dayAllDay.map((inst) => (
            <button
              key={inst.instanceId}
              type="button"
              onClick={() => onSelectInstance(inst)}
              className="px-3 py-1 rounded-full text-xs text-white font-medium cursor-pointer"
              style={{ backgroundColor: getLabelColor(labels, inst.event.labelId) }}
            >
              {inst.event.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto pb-20">
        {HOURS.map((hour) => {
          const slotEvents = instances.filter(
            (inst) =>
              !inst.event.allDay &&
              isSameDay(inst.start, currentDate) &&
              inst.start.getHours() === hour
          );
          const slotKey = `d_${hour}`;
          const isSlotHover = dropTargetKey === slotKey;
          return (
            <div
              key={hour}
              onClick={() => {
                const target = new Date(currentDate);
                target.setHours(hour, 0, 0, 0);
                onQuickCreate(target);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = e.ctrlKey || e.metaKey ? 'copy' : 'move';
                if (dropTargetKey !== slotKey) setDropTargetKey(slotKey);
              }}
              onDragLeave={() => {
                if (dropTargetKey === slotKey) setDropTargetKey(null);
              }}
              onDrop={(e) => handleDropOnTarget(e, currentDate, hour)}
              className={`grid grid-cols-[64px_1fr] border-b border-slate-100 dark:border-slate-800 min-h-[56px] cursor-pointer transition ${
                isSlotHover
                  ? 'bg-emerald-100/60 dark:bg-emerald-900/40'
                  : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="pr-3 pt-2 text-right text-xs text-slate-400 font-medium">
                {String(hour).padStart(2, '0')}:00
              </div>
              <div className="border-l border-slate-100 dark:border-slate-800 p-1.5 space-y-1.5">
                {slotEvents.map((inst) => {
                  const color = getLabelColor(labels, inst.event.labelId);
                  return (
                    <button
                      key={inst.instanceId}
                      type="button"
                      draggable
                      title="點兩下查看／編輯｜拖曳改期｜按住 Ctrl 拖曳可複製"
                      onDragStart={(e) => handleDragStart(e, inst)}
                      onDragEnd={handleDragEnd}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedInstanceId(inst.instanceId);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onSelectInstance(inst);
                      }}
                      className={`event-soft-pill w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing ${
                        draggingInstance?.instanceId === inst.instanceId ? 'opacity-50' : ''
                      } ${
                        focusedInstanceId === inst.instanceId
                          ? 'relative z-10 ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 shadow-md font-bold'
                          : ''
                      }`}
                      style={getSoftPillStyle(color)}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{inst.event.title}</p>
                        <p className="text-xs opacity-90">
                          {format(inst.start, 'HH:mm')} – {format(inst.end, 'HH:mm')}
                          {inst.event.location ? ` · ${inst.event.location}` : ''}
                        </p>
                      </div>
                      {inst.isRecurring && <Repeat className="w-4 h-4 shrink-0 opacity-85" />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
