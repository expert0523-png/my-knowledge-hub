import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Clock } from 'lucide-react';

interface TimePickerProps {
  value: string; // canonical 24h "HH:mm"
  onChange: (nextHHmm: string) => void;
  ariaLabel?: string;
}

const HALF_HOUR_SLOTS: string[] = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, '0');
  const m = i % 2 === 0 ? '00' : '30';
  return `${h}:${m}`;
});

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);

/** Format canonical 24h "HH:mm" to zh-TW 12-hour string, e.g. "00:10" -> "上午 12:10", "13:30" -> "下午 1:30". */
export function format12hZh(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm;
  const h24 = Number(m[1]);
  const min = m[2];
  const period = h24 < 12 ? '上午' : '下午';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${period} ${h12}:${min}`;
}

/** Parse 24h ("1300", "20:15", "930") or 12h ("下午 1:30", "上午12:10", "pm 7:00") into canonical "HH:mm". */
export function parseFlexibleTime(raw: string): string | null {
  let s = raw.trim().replace(/：/g, ':');
  if (!s) return null;

  let period: 'am' | 'pm' | null = null;
  if (/^(上午|早上|凌晨|am)/i.test(s)) {
    period = 'am';
    s = s.replace(/^(上午|早上|凌晨|am)\s*/i, '');
  } else if (/^(下午|晚上|傍晚|pm)/i.test(s)) {
    period = 'pm';
    s = s.replace(/^(下午|晚上|傍晚|pm)\s*/i, '');
  } else if (/(am)$/i.test(s)) {
    period = 'am';
    s = s.replace(/\s*am$/i, '');
  } else if (/(pm)$/i.test(s)) {
    period = 'pm';
    s = s.replace(/\s*pm$/i, '');
  }

  let h = -1;
  let m = 0;

  if (/^\d{1,2}:\d{1,2}$/.test(s)) {
    const [hs, ms] = s.split(':');
    h = Number(hs);
    m = Number(ms);
  } else if (/^\d{4}$/.test(s)) {
    h = Number(s.slice(0, 2));
    m = Number(s.slice(2, 4));
  } else if (/^\d{3}$/.test(s)) {
    h = Number(s.slice(0, 1));
    m = Number(s.slice(1, 3));
  } else if (/^\d{1,2}$/.test(s)) {
    h = Number(s);
    m = 0;
  } else {
    return null;
  }

  if (m < 0 || m > 59) return null;

  if (period) {
    if (h < 1 || h > 12) return null;
    if (period === 'am') {
      h = h === 12 ? 0 : h;
    } else {
      h = h === 12 ? 12 : h + 12;
    }
  } else if (h < 0 || h > 23) {
    return null;
  }

  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function split24h(hhmm: string): { isPm: boolean; h12: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  const h24 = m ? Math.min(23, Math.max(0, Number(m[1]))) : 9;
  const minute = m ? Math.min(59, Math.max(0, Number(m[2]))) : 0;
  const isPm = h24 >= 12;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { isPm, h12, minute };
}

function to24h(isPm: boolean, h12: number, minute: number): string {
  const h24 = isPm ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function TimePicker({ value, onChange, ariaLabel = '選擇時間' }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'quick' | 'fine'>('quick');
  const [manualInput, setManualInput] = useState('');
  const [manualError, setManualError] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minListRef = useRef<HTMLDivElement>(null);

  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 224,
  });

  const { isPm, h12, minute } = split24h(value);

  // Position floating popover safely within viewport
  const updatePosition = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 228;
    const menuEstHeight = 310;
    const margin = 8;

    let left = rect.right - menuWidth;
    if (left < margin) left = margin;
    if (left + menuWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - menuWidth - margin);
    }

    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= menuEstHeight || spaceBelow >= rect.top
        ? Math.min(rect.bottom + 6, window.innerHeight - menuEstHeight - margin)
        : Math.max(margin, rect.top - menuEstHeight - 6);

    setPos({ top, left, width: menuWidth });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open]);

  // Auto-scroll to current/nearest time when opening or switching tabs
  useEffect(() => {
    if (!open) return;
    if (tab === 'quick' && listRef.current) {
      const h24 = isPm ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
      const nearestSlot = `${String(h24).padStart(2, '0')}:${minute < 30 ? '00' : '30'}`;
      const targetEl = listRef.current.querySelector<HTMLElement>(
        `[data-slot="${nearestSlot}"]`
      );
      if (targetEl) {
        const container = listRef.current;
        container.scrollTop = Math.max(
          0,
          targetEl.offsetTop - container.clientHeight / 2 + targetEl.clientHeight / 2
        );
      }
    } else if (tab === 'fine') {
      const hEl = hourListRef.current?.querySelector<HTMLElement>(`[data-hour="${h12}"]`);
      if (hEl && hourListRef.current) {
        hourListRef.current.scrollTop = Math.max(
          0,
          hEl.offsetTop - hourListRef.current.clientHeight / 2 + hEl.clientHeight / 2
        );
      }
      const mEl = minListRef.current?.querySelector<HTMLElement>(`[data-min="${minute}"]`);
      if (mEl && minListRef.current) {
        minListRef.current.scrollTop = Math.max(
          0,
          mEl.offsetTop - minListRef.current.clientHeight / 2 + mEl.clientHeight / 2
        );
      }
    }
  }, [open, tab]);

  // Layered Escape & outside click handling
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        setOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open]);

  const handleOpenToggle = () => {
    if (!open) {
      setTab('quick');
      setManualInput('');
      setManualError(false);
    }
    setOpen((prev) => !prev);
  };

  const applyManualInput = () => {
    const parsed = parseFlexibleTime(manualInput);
    if (!parsed) {
      setManualError(true);
      return;
    }
    setManualError(false);
    onChange(parsed);
    setOpen(false);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={handleOpenToggle}
        className={`w-32 sm:w-36 shrink-0 inline-flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition cursor-pointer ${
          open
            ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100'
            : 'border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 hover:bg-slate-100/80 dark:hover:bg-slate-700/80 text-slate-900 dark:text-slate-100'
        }`}
      >
        <span className="truncate tabular-nums">{format12hZh(value)}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-emerald-500' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            className="fixed z-[80] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
          >
            {/* Mode Switcher: 半小時快選 / 細部手選 */}
            <div className="p-1.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setTab('quick')}
                  className={`py-1.5 rounded-lg transition cursor-pointer ${
                    tab === 'quick'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  半小時快選
                </button>
                <button
                  type="button"
                  onClick={() => setTab('fine')}
                  className={`py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                    tab === 'fine'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  細部時間
                </button>
              </div>
            </div>

            {tab === 'quick' ? (
              <div
                ref={listRef}
                className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800"
              >
                {HALF_HOUR_SLOTS.map((slot) => {
                  const selected = slot === value;
                  return (
                    <button
                      key={slot}
                      type="button"
                      data-slot={slot}
                      onClick={() => {
                        onChange(slot);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-left transition cursor-pointer tabular-nums ${
                        selected
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span>{format12hZh(slot)}</span>
                      {selected && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 space-y-2.5">
                {/* AM / PM toggle */}
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: '上午', pm: false },
                    { label: '下午', pm: true },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onChange(to24h(opt.pm, h12, minute))}
                      className={`py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        isPm === opt.pm
                          ? 'bg-emerald-500 text-white border-emerald-500 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Hour & Minute columns */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-slate-400 text-center mb-1">
                      時
                    </div>
                    <div
                      ref={hourListRef}
                      className="h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800"
                    >
                      {HOURS_12.map((h) => {
                        const active = h === h12;
                        return (
                          <button
                            key={h}
                            type="button"
                            data-hour={h}
                            onClick={() => onChange(to24h(isPm, h, minute))}
                            className={`w-full py-1.5 text-xs tabular-nums transition cursor-pointer ${
                              active
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {h} 時
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-400 text-center mb-1">
                      分
                    </div>
                    <div
                      ref={minListRef}
                      className="h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800"
                    >
                      {MINUTES_60.map((m) => {
                        const active = m === minute;
                        return (
                          <button
                            key={m}
                            type="button"
                            data-min={m}
                            onClick={() => onChange(to24h(isPm, h12, m))}
                            className={`w-full py-1.5 text-xs tabular-nums transition cursor-pointer ${
                              active
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {String(m).padStart(2, '0')} 分
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Direct manual typing fallback (e.g. 1210, 14:45) + Done */}
                <div className="flex gap-1.5 pt-0.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={manualInput}
                    onChange={(e) => {
                      setManualInput(e.target.value);
                      if (manualError) setManualError(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applyManualInput();
                      }
                    }}
                    placeholder="快打 如 1435"
                    className={`flex-1 min-w-0 rounded-lg border px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      manualError
                        ? 'border-rose-400 bg-rose-50/50 dark:bg-rose-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (manualInput.trim()) {
                        applyManualInput();
                      } else {
                        setOpen(false);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
