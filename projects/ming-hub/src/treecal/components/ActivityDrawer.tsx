import { useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import {
  Activity,
  CalendarPlus,
  CheckCircle2,
  MessageCircle,
  Pencil,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { ActivityItem, ActivityType, SharedCalendar } from '../types/calendar';

interface ActivityDrawerProps {
  activities: ActivityItem[];
  calendars: SharedCalendar[];
  onClose: () => void;
  onJumpToActivity: (item: ActivityItem) => void;
  onClearAll: () => Promise<void>;
}

const ACTION_META: Record<
  ActivityType,
  { label: string; colorClass: string; icon: typeof CalendarPlus }
> = {
  event_created: {
    label: '新增行程',
    colorClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    icon: CalendarPlus,
  },
  event_updated: {
    label: '修改行程',
    colorClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    icon: Pencil,
  },
  event_deleted: {
    label: '刪除行程',
    colorClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    icon: Trash2,
  },
  comment_added: {
    label: '新增留言',
    colorClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    icon: MessageCircle,
  },
  memo_created: {
    label: '新增備忘',
    colorClass: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
    icon: StickyNote,
  },
  memo_toggled: {
    label: '更新備忘',
    colorClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: CheckCircle2,
  },
};

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return '剛剛';
  if (diff < 24 * 60 * 60 * 1000) {
    return formatDistanceToNow(new Date(ts), { addSuffix: true, locale: zhTW });
  }
  return format(new Date(ts), 'M/d HH:mm');
}

export function ActivityDrawer({
  activities,
  calendars,
  onClose,
  onJumpToActivity,
  onClearAll,
}: ActivityDrawerProps) {
  const [clearing, setClearing] = useState(false);
  const calMap = new Map(calendars.map((c) => [c.id, c]));

  const handleClear = async () => {
    if (clearing || activities.length === 0) return;
    if (!window.confirm('確定要清除目前顯示日曆的所有異動動態紀錄嗎？')) return;
    setClearing(true);
    try {
      await onClearAll();
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] sm:p-4 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative z-10 w-full sm:max-w-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] sm:h-[600px] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-slate-100 text-base leading-tight">
                異動動態牆
              </h2>
              <p className="text-[11px] text-slate-400">
                追蹤成員的新增、修改、刪除與留言紀錄
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {activities.length > 0 && (
              <button
                type="button"
                disabled={clearing}
                onClick={handleClear}
                title="清除動態紀錄"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{clearing ? '清除中...' : '清除'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Feed list */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5 safe-bottom">
          {activities.length === 0 ? (
            <div className="text-center py-14 space-y-2">
              <Activity className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                目前還沒有異動紀錄
              </p>
              <p className="text-xs text-slate-400">
                之後新增、編輯行程或留言時，動態會即時出現在這裡。
              </p>
            </div>
          ) : (
            activities.map((item) => {
              const meta = ACTION_META[item.type] ?? ACTION_META.event_updated;
              const Icon = meta.icon;
              const cal = calMap.get(item.calendarId);
              const clickable =
                Boolean(item.targetDate) && item.type !== 'event_deleted';

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (clickable) onJumpToActivity(item);
                  }}
                  className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 transition ${
                    clickable
                      ? 'hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-white dark:hover:bg-slate-800 cursor-pointer'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center justify-center shrink-0">
                        {item.actorName.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {item.actorName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${meta.colorClass}`}
                      >
                        <Icon className="w-3 h-3" />
                        {meta.label}
                      </span>
                      {cal && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-300">
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: cal.color }}
                          />
                          {cal.name}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 mt-0.5">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>

                  <div className="mt-2 pl-8 space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                      {item.targetTitle}
                    </p>
                    {item.detail && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                        {item.detail}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
