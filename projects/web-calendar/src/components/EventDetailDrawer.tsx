import { useEffect, useRef, useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import {
  AlignLeft,
  Bell,
  Clock,
  MapPin,
  MessageCircle,
  Pencil,
  Repeat,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { describeRRule } from '../lib/recurrence';
import {
  addEventComment,
  deleteEventComment,
  subscribeEventComments,
} from '../lib/storage';
import {
  formatReminderLabel,
  type CalendarLabel,
  type EventComment,
  type EventInstance,
  type UserProfile,
} from '../types/calendar';

interface EventDetailDrawerProps {
  user: UserProfile;
  instance: EventInstance;
  label: CalendarLabel | undefined;
  onClose: () => void;
  onEdit: () => void;
  onDelete: (scope: 'single' | 'all') => Promise<void>;
}

export function EventDetailDrawer({
  user,
  instance,
  label,
  onClose,
  onEdit,
  onDelete,
}: EventDetailDrawerProps) {
  const { event } = instance;
  const [comments, setComments] = useState<EventComment[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmRecurringDelete, setConfirmRecurringDelete] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribeEventComments(user, event.calendarId, event.id, (list) => {
      setComments(list);
    });
  }, [user, event.calendarId, event.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await addEventComment(
        user,
        event.calendarId,
        event.id,
        draft,
        event.title,
        format(instance.start, 'yyyy-MM-dd')
      );
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async () => {
    if (instance.isRecurring) {
      setConfirmRecurringDelete(true);
      return;
    }
    if (!window.confirm(`確定要刪除行程「${event.title}」嗎？`)) return;
    setDeleting(true);
    try {
      await onDelete('all');
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const handleRecurringDelete = async (scope: 'single' | 'all') => {
    setDeleting(true);
    try {
      await onDelete(scope);
      onClose();
    } finally {
      setDeleting(false);
      setConfirmRecurringDelete(false);
    }
  };

  const color = label?.color ?? '#10b981';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] sm:p-4 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative z-10 w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] sm:h-[620px] flex flex-col overflow-hidden">
        {/* Top color accent bar + actions */}
        <div
          className="px-5 py-4 text-white flex items-start justify-between gap-3 shrink-0"
          style={{ backgroundColor: color }}
        >
          <div className="min-w-0">
            <span className="inline-block text-[11px] font-medium bg-white/20 px-2 py-0.5 rounded-full mb-1.5">
              {label?.name ?? '行程'}
            </span>
            <h2 className="text-lg font-bold leading-snug break-words">{event.title}</h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onEdit}
              title="編輯行程"
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              title="刪除行程"
              className="p-2 rounded-xl bg-white/15 hover:bg-rose-600/80 transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="關閉"
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline recurring delete confirmation */}
        {confirmRecurringDelete && (
          <div className="px-5 py-3 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-800/70 space-y-2 shrink-0">
            <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
              這是一筆重複行程，要刪除哪個範圍？
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleRecurringDelete('single')}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                僅刪除此筆 ({format(instance.start, 'M/d')})
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleRecurringDelete('all')}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                刪除全部重複
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmRecurringDelete(false)}
                className="px-3 py-1.5 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                取消
              </button>
            </div>
          </div>
        )}

        {/* Event metadata */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 space-y-2.5 text-sm text-slate-700 dark:text-slate-200 shrink-0">
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div>
              {event.allDay ? (
                <p className="font-medium">
                  {format(instance.start, 'yyyy/MM/dd (EEE)', { locale: zhTW })} · 全天
                </p>
              ) : (
                <p className="font-medium">
                  {format(instance.start, 'yyyy/MM/dd (EEE) HH:mm', { locale: zhTW })} –{' '}
                  {format(instance.end, 'HH:mm')}
                </p>
              )}
            </div>
          </div>

          {event.rrule && (
            <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
              <Repeat className="w-4 h-4 shrink-0" />
              <span className="text-xs font-medium">{describeRRule(event.rrule)}</span>
            </div>
          )}

          {formatReminderLabel(event.reminderMinutes) && (
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
              <Bell className="w-4 h-4 shrink-0" />
              <span className="text-xs font-medium">
                推播提醒：{formatReminderLabel(event.reminderMinutes)}
              </span>
            </div>
          )}

          {event.location && (
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <span>{event.location}</span>
            </div>
          )}

          {event.description && (
            <div className="flex items-start gap-2.5">
              <AlignLeft className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <p className="whitespace-pre-wrap text-slate-600 text-xs leading-relaxed">
                {event.description}
              </p>
            </div>
          )}

          <p className="text-[11px] text-slate-400 pt-1">
            建立者：{event.createdByName}
          </p>
        </div>

        {/* TimeTree-style Event Comments Chat */}
        <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <MessageCircle className="w-4 h-4 text-emerald-500" />
            <span>活動留言板（{comments.length}）</span>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {comments.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400">
                還沒有留言，在下方留個備忘或跟成員討論這個行程吧！
              </div>
            ) : (
              comments.map((cmt) => {
                const isMine = cmt.authorId === user.uid;
                return (
                  <div
                    key={cmt.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5 px-1">
                      <span className="text-[11px] font-medium text-slate-500">
                        {cmt.authorName}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {format(new Date(cmt.createdAt), 'MM/dd HH:mm')}
                      </span>
                      {isMine && (
                        <button
                          type="button"
                          onClick={() =>
                            deleteEventComment(user, event.calendarId, event.id, cmt.id)
                          }
                          className="text-[10px] text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          刪除
                        </button>
                      )}
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-2xs ${
                        isMine
                          ? 'bg-emerald-500 text-white rounded-tr-sm'
                          : 'bg-white text-slate-800 border border-slate-100 rounded-tl-sm'
                      }`}
                    >
                      {cmt.body}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 safe-bottom"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="輸入留言或備忘..."
              className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-4 py-2 text-sm focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="發送留言"
              className="p-2.5 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-xs transition cursor-pointer disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
