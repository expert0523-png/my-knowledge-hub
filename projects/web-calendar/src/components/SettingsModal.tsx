import { format } from 'date-fns';
import {
  Check,
  Copy,
  Download,
  Palette,
  RefreshCw,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  THEME_OPTIONS,
  type AppTheme,
  type SharedCalendar,
} from '../types/calendar';

interface SettingsModalProps {
  activeCalendar: SharedCalendar | null;
  theme: AppTheme;
  dgpaYear: number;
  dgpaSyncedAt: number | null;
  dgpaSyncing: boolean;
  dgpaAutoSync: boolean;
  printFestivalIcons: boolean;
  onClose: () => void;
  onSelectTheme: (theme: AppTheme) => void;
  onSyncDgpa: () => Promise<void>;
  onToggleDgpaAutoSync: (enabled: boolean) => void;
  onTogglePrintFestivalIcons: (enabled: boolean) => void;
  onRegenerateInvite: () => Promise<void>;
  onImportIcs: () => void;
  onExportIcs: () => void;
}

export function SettingsModal({
  activeCalendar,
  theme,
  dgpaYear,
  dgpaSyncedAt,
  dgpaSyncing,
  dgpaAutoSync,
  printFestivalIcons,
  onClose,
  onSelectTheme,
  onSyncDgpa,
  onToggleDgpaAutoSync,
  onTogglePrintFestivalIcons,
  onRegenerateInvite,
  onImportIcs,
  onExportIcs,
}: SettingsModalProps) {
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);

  const handleCopyInvite = async () => {
    if (!activeCalendar) return;
    const url = `${window.location.origin}/?invite=${activeCalendar.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('複製邀請連結分享給成員：', url);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] sm:p-4 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-500" />
            <h2 className="font-bold text-base">設定與工具</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pt-5 pb-6 space-y-5">
          {/* Theme Style Picker */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              介面風格主題
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {THEME_OPTIONS.map((opt) => {
                const selected = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectTheme(opt.id)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      selected
                        ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/40'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {opt.name}
                      </span>
                      <div className="flex items-center -space-x-1">
                        {opt.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Shared Calendar Invite */}
          {activeCalendar && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                共享日曆邀請（{activeCalendar.name}）
              </h3>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>邀請碼（目前 {activeCalendar.members.length} 位成員）</span>
                  <code className="font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                    {activeCalendar.inviteCode}
                  </code>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 dark:text-emerald-400">已複製邀請連結</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>複製邀請連結</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={rotating}
                    title="重設邀請碼（舊連結將立即失效）"
                    onClick={async () => {
                      if (!window.confirm('重設後舊的邀請連結會立即失效（已加入的成員不受影響），確定重設？')) return;
                      setRotating(true);
                      try {
                        await onRegenerateInvite();
                      } finally {
                        setRotating(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 py-2 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 transition cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                    重設
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Taiwan DGPA Official Holiday Sync */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              台灣人事行政總處（補班／補假）
            </h3>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {dgpaYear} 年辦公日曆表
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {dgpaSyncedAt
                      ? `上次同步：${format(new Date(dgpaSyncedAt), 'yyyy/MM/dd HH:mm')}`
                      : '尚未同步（目前使用內建假日）'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSyncDgpa}
                  disabled={dgpaSyncing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${dgpaSyncing ? 'animate-spin' : ''}`} />
                  {dgpaSyncing ? '同步中' : '立即同步'}
                </button>
              </div>
              <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                <span>切換年份時自動同步補班／補假</span>
                <input
                  type="checkbox"
                  checked={dgpaAutoSync}
                  onChange={(e) => onToggleDgpaAutoSync(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                <span>列印／存 PDF 時顯示節日圖示</span>
                <input
                  type="checkbox"
                  checked={printFestivalIcons}
                  onChange={(e) => onTogglePrintFestivalIcons(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
              </label>
            </div>
          </section>

          {/* ICS Import / Export */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              行事曆匯入／匯出（.ics）
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onImportIcs();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-emerald-500" />
                匯入 .ics
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportIcs();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-500" />
                匯出 .ics
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
