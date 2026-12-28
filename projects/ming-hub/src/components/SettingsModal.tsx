import React, { useState } from 'react';
import { Cloud, KeyRound, LogIn, LogOut, RotateCcw, ShieldCheck, X } from 'lucide-react';
import type { UserProfile } from '../types/hub';

interface SettingsModalProps {
  user: UserProfile | null;
  isDemoMode: boolean;
  isFirebaseConfigured: boolean;
  isOwner: boolean;
  geminiApiKey: string;
  onSaveGeminiKey: (key: string) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  user,
  isDemoMode,
  isFirebaseConfigured,
  isOwner,
  geminiApiKey,
  onSaveGeminiKey,
  onSignIn,
  onSignOut,
  onClose,
}) => {
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiKey(keyInput);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleResetDemo = () => {
    localStorage.removeItem('minghub_demo_state_v1');
    window.location.reload();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-divider-light bg-surface-light p-5 pb-6 shadow-2xl dark:border-divider-dark dark:bg-surface-dark"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            中控台設定與連線狀態
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Firebase & Auth Status */}
          <div className="rounded-xl border border-divider-light bg-panel-light p-3.5 dark:border-divider-dark dark:bg-panel-dark">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cloud className="h-4 w-4 text-emerald-500" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Firebase 專案：treecal-ming-2026
                </span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  isDemoMode
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {isDemoMode ? '本機 Demo 模式' : '雲端即時同步'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {isFirebaseConfigured
                ? user
                  ? `已登入：${user.email}${isOwner ? '（擁有者：解鎖完整中控台）' : '（共享日曆成員）'}`
                  : '請使用 Google 帳號登入以同步雲端資料。'
                : '尚未偵測到 .env.local 的 Firebase 金鑰，目前自動運行本機擬真 Demo 模式，所有操作皆會儲存在瀏覽器。'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {isFirebaseConfigured && !user && (
                <button
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <LogIn className="h-3.5 w-3.5" /> Google 登入
                </button>
              )}
              {isFirebaseConfigured && user && (
                <button
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-divider-light px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:border-divider-dark dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" /> 登出
                </button>
              )}
              {isDemoMode && (
                <button
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-divider-light px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:border-divider-dark dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> 重置 Demo 示範資料
                </button>
              )}
            </div>
          </div>

          {/* Optional Gemini API Key for Prompt Polish */}
          <form
            onSubmit={handleSaveKey}
            className="rounded-xl border border-divider-light bg-panel-light p-3.5 dark:border-divider-dark dark:bg-panel-dark"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-500" />
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                指令產生器：本機 Gemini API Key（選配）
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              僅存於此瀏覽器 localStorage，不經後端。填入後可在「指令產生器 → 草稿一鍵整理」即時潤飾口語想法；未填仍可使用零 API Key 封裝模式。
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="AIzaSy..."
                className="min-w-0 flex-1 rounded-lg border border-divider-light bg-surface-light px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-divider-dark dark:bg-surface-dark dark:text-slate-100"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {savedNotice ? '已儲存' : '儲存'}
              </button>
            </div>
          </form>

          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              深淺色切換已置於頂部工具列；健康數據、Skill 看板與指令產生器受 Firestore 擁有者白名單保護。
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
