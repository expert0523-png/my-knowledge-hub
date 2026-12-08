import { useState, type FormEvent } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Circle,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { CalendarMemo } from '../types/calendar';

interface KeepDrawerProps {
  memos: CalendarMemo[];
  onClose: () => void;
  onAddMemo: (title: string, notes: string) => Promise<void>;
  onToggleMemo: (memoId: string, checked: boolean) => Promise<void>;
  onDeleteMemo: (memoId: string) => Promise<void>;
  onConvertToEvent: (memo: CalendarMemo) => void;
}

export function KeepDrawer({
  memos,
  onClose,
  onAddMemo,
  onToggleMemo,
  onDeleteMemo,
  onConvertToEvent,
}: KeepDrawerProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onAddMemo(title, notes);
      setTitle('');
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px] no-print">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full sm:max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <StickyNote className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                備忘與待辦清單（Keep）
              </h2>
              <p className="text-[11px] text-slate-400">
                還沒決定日期的事情先記這裡，隨時一鍵轉成行程
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Add form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2"
        >
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="新增待辦或備忘（如：預約洗冷氣、買生日禮物）"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="補充說明（選填）"
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              加入
            </button>
          </div>
        </form>

        {/* Memo list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 safe-bottom">
          {memos.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              目前沒有備忘項目，把腦中想到的事記下來吧！
            </div>
          ) : (
            memos.map((memo) => (
              <div
                key={memo.id}
                className={`p-3 rounded-2xl border transition flex items-start gap-2.5 ${
                  memo.checked
                    ? 'bg-slate-50 dark:bg-slate-950/40 border-slate-100 dark:border-slate-800 opacity-65'
                    : 'bg-white dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleMemo(memo.id, !memo.checked)}
                  className="mt-0.5 text-emerald-500 hover:text-emerald-600 cursor-pointer shrink-0"
                  aria-label="切換完成狀態"
                >
                  {memo.checked ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-semibold break-words ${
                      memo.checked
                        ? 'line-through text-slate-400'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {memo.title}
                  </p>
                  {memo.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                      {memo.notes}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    {!memo.checked && (
                      <button
                        type="button"
                        onClick={() => onConvertToEvent(memo)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 px-2 py-0.5 rounded-md cursor-pointer"
                      >
                        <CalendarPlus className="w-3 h-3" />
                        轉成行程
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteMemo(memo.id)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      刪除
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
