import { useRef, useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { X } from 'lucide-react';
import { buildRRuleString, parseRecurrencePreset } from '../lib/recurrence';
import {
  REMINDER_OPTIONS,
  type CalendarEvent,
  type CalendarLabel,
  type RecurrencePreset,
  type SharedCalendar,
} from '../types/calendar';

interface EventModalProps {
  calendars: SharedCalendar[];
  initialCalendarId: string;
  labelsByCal: Record<string, CalendarLabel[]>;
  initialDate: Date;
  editingEvent: CalendarEvent | null;
  editingOccurrenceStart?: Date | null;
  prefillTitle?: string;
  prefillDescription?: string;
  onClose: () => void;
  onSave: (
    targetCalendarId: string,
    data: Omit<
      CalendarEvent,
      'id' | 'calendarId' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'
    >,
    existingId?: string,
    editScope?: 'single' | 'all'
  ) => Promise<void>;
}

function toDateInput(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

function toTimeInput(d: Date): string {
  return format(d, 'HH:mm');
}

const TIME_PRESETS_24H = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, '0');
  const m = i % 2 === 0 ? '00' : '30';
  return `${h}:${m}`;
});

/**
 * Parses flexible 24-hour inputs like "2000", "20:00", "930", "9:30", "8" into "HH:mm".
 */
function normalize24hTime(raw: string): string | null {
  const s = raw.trim().replace('：', ':');
  if (!s) return null;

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

  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function EventModal({
  calendars,
  initialCalendarId,
  labelsByCal,
  initialDate,
  editingEvent,
  editingOccurrenceStart = null,
  prefillTitle = '',
  prefillDescription = '',
  onClose,
  onSave,
}: EventModalProps) {
  const isEditingRecurring = Boolean(editingEvent?.rrule && editingOccurrenceStart);
  const [editScope, setEditScope] = useState<'single' | 'all'>(
    isEditingRecurring ? 'single' : 'all'
  );

  const eventDurationMs = editingEvent
    ? Math.max(0, new Date(editingEvent.endAt).getTime() - new Date(editingEvent.startAt).getTime())
    : 60 * 60 * 1000;

  const defaultStart =
    isEditingRecurring && editingOccurrenceStart
      ? editingOccurrenceStart
      : editingEvent
      ? new Date(editingEvent.startAt)
      : initialDate;
  const defaultEnd =
    isEditingRecurring && editingOccurrenceStart
      ? new Date(editingOccurrenceStart.getTime() + eventDurationMs)
      : editingEvent
      ? new Date(editingEvent.endAt)
      : new Date(initialDate.getTime() + 60 * 60 * 1000);

  const parsedRecurrence = parseRecurrencePreset(editingEvent?.rrule ?? null);

  const [targetCalendarId, setTargetCalendarId] = useState(
    editingEvent?.calendarId ?? initialCalendarId
  );
  const labels = labelsByCal[targetCalendarId] ?? [];

  const [title, setTitle] = useState(editingEvent?.title ?? prefillTitle);
  const [labelId, setLabelId] = useState(editingEvent?.labelId ?? labels[0]?.id ?? '');
  const [allDay, setAllDay] = useState(editingEvent?.allDay ?? false);
  const [startDate, setStartDate] = useState(toDateInput(defaultStart));
  const [startTime, setStartTime] = useState(toTimeInput(defaultStart));
  const [endDate, setEndDate] = useState(toDateInput(defaultEnd));
  const [endTime, setEndTime] = useState(toTimeInput(defaultEnd));
  const [recurrence, setRecurrence] = useState<RecurrencePreset>(parsedRecurrence.preset);
  const [untilDate, setUntilDate] = useState(parsedRecurrence.until);
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(
    editingEvent?.reminderMinutes ?? null
  );
  const [location, setLocation] = useState(editingEvent?.location ?? '');
  const [description, setDescription] = useState(editingEvent?.description ?? prefillDescription);
  const [saving, setSaving] = useState(false);

  // Preserve stable duration across keystrokes so typing "2200" never jumps mid-input
  const durationMsRef = useRef<number>(
    Math.max(60 * 60 * 1000, defaultEnd.getTime() - defaultStart.getTime())
  );

  const syncEndFromStart = (sDate: string, sTimeNorm: string) => {
    const nextStart = new Date(`${sDate}T${sTimeNorm}:00`);
    if (Number.isNaN(nextStart.getTime())) return;
    const nextEnd = new Date(nextStart.getTime() + durationMsRef.current);
    setEndDate(toDateInput(nextEnd));
    if (!allDay) setEndTime(toTimeInput(nextEnd));
  };

  const updateSavedDuration = (sDate: string, sTime: string, eDate: string, eTime: string) => {
    const sNorm = normalize24hTime(sTime);
    const eNorm = normalize24hTime(eTime);
    if (!sNorm || !eNorm) return;
    const s = new Date(`${sDate}T${sNorm}:00`);
    const e = new Date(`${eDate}T${eNorm}:00`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e > s) {
      durationMsRef.current = e.getTime() - s.getTime();
    }
  };

  const handleStartDateChange = (nextStartDate: string) => {
    setStartDate(nextStartDate);
    if (!nextStartDate) return;
    const sNorm = allDay ? '00:00' : (normalize24hTime(startTime) ?? '09:00');
    syncEndFromStart(nextStartDate, sNorm);
  };

  const handleStartTimeChange = (nextStartTime: string) => {
    setStartTime(nextStartTime);
    // Only auto-sync while typing if user selected a full "HH:mm" preset from dropdown
    if (/^\d{2}:\d{2}$/.test(nextStartTime)) {
      syncEndFromStart(startDate, nextStartTime);
    }
  };

  const handleStartTimeBlur = () => {
    const norm = normalize24hTime(startTime);
    if (norm) {
      setStartTime(norm);
      syncEndFromStart(startDate, norm);
    }
  };

  const handleEndTimeBlur = () => {
    const norm = normalize24hTime(endTime);
    if (norm) {
      setEndTime(norm);
      updateSavedDuration(startDate, startTime, endDate, norm);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const normStartTime = normalize24hTime(startTime) ?? '09:00';
      const normEndTime = normalize24hTime(endTime) ?? '10:00';
      const start = allDay
        ? new Date(`${startDate}T00:00:00`)
        : new Date(`${startDate}T${normStartTime}:00`);
      let end = allDay
        ? new Date(`${endDate}T23:59:59`)
        : new Date(`${endDate}T${normEndTime}:00`);
      if (end < start) {
        end = new Date(start.getTime() + 60 * 60 * 1000);
      }

      const rrule =
        isEditingRecurring && editScope === 'single'
          ? null
          : buildRRuleString(
              recurrence,
              start,
              untilDate ? new Date(`${untilDate}T23:59:59`) : null
            );

      await onSave(
        targetCalendarId,
        {
          title: title.trim(),
          labelId: labelId || labels[0]?.id || '',
          allDay,
          startAt: start.toISOString(),
          endAt: end.toISOString(),
          rrule,
          reminderMinutes,
          location: location.trim(),
          description: description.trim(),
        },
        editingEvent?.id,
        isEditingRecurring ? editScope : 'all'
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-bold text-slate-900 dark:text-slate-100">
            {editingEvent ? '編輯行程' : '新增行程'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {/* Recurring edit scope picker */}
          {isEditingRecurring && editingOccurrenceStart && (
            <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-3 space-y-2">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                這是一筆重複行程，請選擇修改範圍：
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditScope('single');
                    const s = editingOccurrenceStart;
                    const e = new Date(s.getTime() + eventDurationMs);
                    setStartDate(toDateInput(s));
                    setEndDate(toDateInput(e));
                  }}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    editScope === 'single'
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-amber-200 dark:border-amber-800 hover:bg-amber-50'
                  }`}
                >
                  僅修改這一次 ({format(editingOccurrenceStart, 'M/d')})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditScope('all');
                    if (editingEvent) {
                      setStartDate(toDateInput(new Date(editingEvent.startAt)));
                      setEndDate(toDateInput(new Date(editingEvent.endAt)));
                    }
                  }}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    editScope === 'all'
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-amber-200 dark:border-amber-800 hover:bg-amber-50'
                  }`}
                >
                  修改全部重複行程
                </button>
              </div>
            </div>
          )}

          <div>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="行程標題（例如：家人聚餐、看牙醫）"
              className="w-full text-base font-semibold border-b-2 border-slate-200 focus:border-emerald-500 pb-2 focus:outline-none"
            />
          </div>

          {/* Calendar Picker (works for both creating and moving an existing event between calendars) */}
          {calendars.length > 1 && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">歸屬日曆</label>
              <div className="flex flex-wrap gap-2">
                {calendars.map((cal) => {
                  const selected = cal.id === targetCalendarId;
                  return (
                    <button
                      key={cal.id}
                      type="button"
                      onClick={() => {
                        if (cal.id === targetCalendarId) return;
                        const currentLabelName = labels.find((l) => l.id === labelId)?.name;
                        setTargetCalendarId(cal.id);
                        const nextLabels = labelsByCal[cal.id] ?? [];
                        const sameNameMatch = currentLabelName
                          ? nextLabels.find((l) => l.name === currentLabelName)
                          : undefined;
                        setLabelId(sameNameMatch?.id ?? nextLabels[0]?.id ?? '');
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 border transition cursor-pointer ${
                        selected
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                      style={selected ? { backgroundColor: cal.color } : undefined}
                    >
                      {!selected && (
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: cal.color }}
                        />
                      )}
                      {cal.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Color Label Picker */}
          {labels.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-2">顏色分類</label>
              <div className="flex flex-wrap gap-2">
                {labels.map((lbl) => {
                  const selected = lbl.id === labelId;
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => setLabelId(lbl.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 border transition cursor-pointer ${
                        selected
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                      style={selected ? { backgroundColor: lbl.color } : undefined}
                    >
                      {!selected && (
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: lbl.color }}
                        />
                      )}
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* All-day toggle */}
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span className="text-sm font-medium text-slate-700">全天活動</span>
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 rounded"
            />
          </label>

          {/* Start / End (24h text+datalist so typing 1300 / 2000 always works accurately) */}
          <datalist id="treecal-time-24h">
            {TIME_PRESETS_24H.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                開始{!allDay && <span className="text-slate-400 font-normal ml-1">（24 小時制，可直接打 1300、2000）</span>}
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {!allDay && (
                  <input
                    type="text"
                    inputMode="numeric"
                    list="treecal-time-24h"
                    required
                    value={startTime}
                    placeholder="HH:mm"
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    onBlur={handleStartTimeBlur}
                    className="w-28 sm:w-32 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">結束</label>
              <div className="flex gap-2">
                <input
                  type="date"
                  required
                  value={endDate}
                  min={startDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    updateSavedDuration(startDate, startTime, e.target.value, endTime);
                  }}
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {!allDay && (
                  <input
                    type="text"
                    inputMode="numeric"
                    list="treecal-time-24h"
                    required
                    value={endTime}
                    placeholder="HH:mm"
                    onChange={(e) => setEndTime(e.target.value)}
                    onBlur={handleEndTimeBlur}
                    className="w-28 sm:w-32 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Recurrence */}
          {isEditingRecurring && editScope === 'single' ? (
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 rounded-xl px-3 py-2">
              此修改僅套用於該日，儲存後會獨立為單次行程，原本其他日期的重複行程不受影響。
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">重複頻率</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrencePreset)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="none">不重複</option>
                <option value="daily">每天重複</option>
                <option value="weekly">每週重複</option>
                <option value="monthly">每月重複</option>
                <option value="yearly">每年重複</option>
              </select>
            </div>
            {recurrence !== 'none' && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  重複截止日（選填）
                </label>
                <input
                  type="date"
                  value={untilDate}
                  min={startDate}
                  onChange={(e) => setUntilDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}
            </div>
          )}

          {/* Reminder */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">推播提醒</label>
            <select
              value={reminderMinutes === null ? '' : String(reminderMinutes)}
              onChange={(e) =>
                setReminderMinutes(e.target.value === '' ? null : Number(e.target.value))
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {REMINDER_OPTIONS.map((opt) => (
                <option key={String(opt.value)} value={opt.value === null ? '' : String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Location */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">地點（選填）</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="輸入地址或餐廳名稱"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">備忘說明（選填）</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="補充細節、要帶的東西或連結..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 safe-bottom">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {saving ? '儲存中...' : editingEvent ? '儲存修改' : '建立行程'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
