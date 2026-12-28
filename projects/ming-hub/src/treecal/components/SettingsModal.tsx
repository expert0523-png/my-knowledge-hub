import { format } from 'date-fns';
import {
  Bell,
  BellOff,
  Check,
  Copy,
  Download,
  Palette,
  RefreshCw,
  Settings,
  Upload,
  UserMinus,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  THEME_OPTIONS,
  type AppTheme,
  type SharedCalendar,
  type UserProfile,
} from '../types/calendar';
import type { PushStatus } from '../lib/push';

interface SettingsModalProps {
  user: UserProfile;
  calendars: SharedCalendar[];
  activeCalendar: SharedCalendar | null;
  theme: AppTheme;
  dgpaYear: number;
  dgpaSyncedAt: number | null;
  dgpaSyncing: boolean;
  dgpaAutoSync: boolean;
  printFestivalIcons: boolean;
  pushStatus: PushStatus;
  pushBusy: boolean;
  onClose: () => void;
  onSelectCalendar: (calendarId: string) => void;
  onSelectTheme: (theme: AppTheme) => void;
  onSyncDgpa: () => Promise<void>;
  onToggleDgpaAutoSync: (enabled: boolean) => void;
  onTogglePrintFestivalIcons: (enabled: boolean) => void;
  onEnablePush: () => Promise<void>;
  onDisablePush: () => Promise<void>;
  onTestPush: () => Promise<void>;
  onRegenerateInvite: () => Promise<void>;
  onRemoveMember: (targetUid: string, displayName: string) => Promise<void>;
  onImportIcs: () => void;
  onExportIcs: () => void;
}

export function SettingsModal({
  user,
  calendars,
  activeCalendar,
  theme,
  dgpaYear,
  dgpaSyncedAt,
  dgpaSyncing,
  dgpaAutoSync,
  printFestivalIcons,
  pushStatus,
  pushBusy,
  onClose,
  onSelectCalendar,
  onSelectTheme,
  onSyncDgpa,
  onToggleDgpaAutoSync,
  onTogglePrintFestivalIcons,
  onEnablePush,
  onDisablePush,
  onTestPush,
  onRegenerateInvite,
  onRemoveMember,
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

          {/* Shared Calendar Invite & Member Management */}
          {activeCalendar && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  共享日曆邀請與成員
                </h3>
                {calendars.length > 1 ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {calendars.map((cal) => {
                      const selected = cal.id === activeCalendar.id;
                      return (
                        <button
                          key={cal.id}
                          type="button"
                          onClick={() => {
                            setCopied(false);
                            onSelectCalendar(cal.id);
                          }}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 border transition cursor-pointer ${
                            selected
                              ? 'text-white border-transparent shadow-2xs'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                          style={selected ? { backgroundColor: cal.color } : undefined}
                        >
                          {!selected && (
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: cal.color }}
                            />
                          )}
                          {cal.name}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {activeCalendar.name}
                  </span>
                )}
              </div>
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

                {/* Member list & management */}
                <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    成員管理（{activeCalendar.members.length} 人）
                  </p>
                  {activeCalendar.members.map((m) => {
                    const isOwner = m.uid === activeCalendar.createdBy;
                    const isSelf = m.uid === user.uid;
                    const canRemove =
                      !isOwner &&
                      (activeCalendar.createdBy === user.uid || isSelf);
                    return (
                      <div
                        key={m.uid}
                        className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {m.displayName}
                            {isSelf && (
                              <span className="ml-1 text-[10px] font-normal text-slate-400">
                                （你）
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">{m.email}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              isOwner
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {isOwner ? '建立者' : '成員'}
                          </span>
                          {canRemove && (
                            <button
                              type="button"
                              title={isSelf ? '退出此共享日曆' : `移除成員 ${m.displayName}`}
                              onClick={async () => {
                                const msg = isSelf
                                  ? `確定要退出共享日曆「${activeCalendar.name}」嗎？`
                                  : `確定要將「${m.displayName}」移出「${activeCalendar.name}」嗎？`;
                                if (!window.confirm(msg)) return;
                                await onRemoveMember(m.uid, m.displayName);
                              }}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Push Notifications (FCM Web Push) */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              行程推播提醒（手機 PWA / 電腦桌面）
            </h3>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {pushStatus === 'enabled'
                      ? '此裝置已開啟推播通知'
                      : pushStatus === 'denied'
                        ? '瀏覽器已封鎖通知權限'
                        : pushStatus === 'ios-needs-pwa'
                          ? '需先加入主畫面才能推播'
                          : pushStatus === 'unsupported'
                            ? '目前瀏覽器不支援推播'
                            : '尚未開啟此裝置推播'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {pushStatus === 'ios-needs-pwa'
                      ? 'iPhone / iPad 請點 Safari「分享 → 加入主畫面」，再從主畫面圖示打開開啟通知。'
                      : pushStatus === 'denied'
                        ? '請到瀏覽器網址列或系統設定中重新允許 TreeCal 的通知權限。'
                        : '開啟後，有設定提醒的行程時間一到就會自動推送到本裝置。'}
                  </p>
                </div>
                {pushStatus === 'enabled' ? (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={onDisablePush}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <BellOff className="w-3.5 h-3.5" />
                    停用
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pushBusy || pushStatus === 'unsupported' || pushStatus === 'denied'}
                    onClick={onEnablePush}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    {pushBusy ? '設定中...' : '開啟通知'}
                  </button>
                )}
              </div>
              {pushStatus === 'enabled' && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex justify-end">
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={onTestPush}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                  >
                    發送測試通知
                  </button>
                </div>
              )}
            </div>
          </section>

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
