import { useState } from 'react';
import { format } from 'date-fns';
import { MapPin, Repeat, Search, X } from 'lucide-react';
import { filterEventsByQuery } from '../lib/recurrence';
import type { CalendarEvent, CalendarLabel } from '../types/calendar';

interface SearchModalProps {
  events: CalendarEvent[];
  labels: CalendarLabel[];
  onClose: () => void;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function SearchModal({
  events,
  labels,
  onClose,
  onSelectEvent,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const results = filterEventsByQuery(events, query, labels);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-900/45 backdrop-blur-[1px] p-4 pt-12 sm:pt-20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋行程標題、地點、備忘或標籤..."
            className="flex-1 text-sm bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {!query.trim() ? (
            <p className="text-center text-xs text-slate-400 py-10">
              輸入關鍵字即時搜尋本共享日曆中的所有行程
            </p>
          ) : results.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-10">
              找不到符合「{query}」的行程
            </p>
          ) : (
            <div className="space-y-2">
              {results.map((ev) => {
                const lbl = labels.find((l) => l.id === ev.labelId);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      onSelectEvent(ev);
                      onClose();
                    }}
                    className="w-full text-left p-3 rounded-2xl hover:bg-slate-50 border border-slate-100 flex items-start gap-3 transition cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: lbl?.color ?? '#10b981' }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {ev.title}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {format(new Date(ev.startAt), 'yyyy/MM/dd')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                        {lbl && <span>{lbl.name}</span>}
                        {ev.rrule && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-600">
                            <Repeat className="w-3 h-3" /> 重複
                          </span>
                        )}
                        {ev.location && (
                          <span className="inline-flex items-center gap-0.5 truncate">
                            <MapPin className="w-3 h-3 shrink-0" /> {ev.location}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
