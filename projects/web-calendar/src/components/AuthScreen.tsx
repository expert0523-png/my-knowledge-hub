import { useState } from 'react';
import { CalendarDays, Sparkles } from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import { enterDemoMode, signInWithGoogle } from '../lib/storage';

export function AuthScreen() {
  const [demoName, setDemoName] = useState('Ming');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200/80 dark:border-slate-800 p-7 sm:p-8">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-200 dark:shadow-emerald-950 mb-3">
            <CalendarDays className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            TreeCal 共享行事曆
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            電腦與手機即時同步的家庭／團隊共享日曆
          </p>
        </div>

        {isFirebaseConfigured ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.56-5.17 3.56-8.66z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.3 14.28A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.56.38-2.28v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4.01-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4.01 3.1c.94-2.84 3.58-4.95 6.7-4.95z"
                />
              </svg>
              <span>{loading ? '登入中...' : '使用 Google 帳號登入'}</span>
            </button>

            {error && (
              <p className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <p className="text-center text-[11px] text-slate-400 pt-1">
              由 Google 帳號安全驗證，無須額外記憶密碼
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 leading-relaxed">
              <p className="font-semibold flex items-center gap-1.5 mb-1">
                <Sparkles className="w-4 h-4 text-amber-600" />
                目前為「本機試用模式（Demo Mode）」
              </p>
              <p>
                尚未偵測到 <code className="bg-amber-100 px-1 rounded">.env.local</code> 的 Firebase 金鑰。你可以直接進入體驗完整功能！
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">你的暱稱</label>
              <input
                type="text"
                value={demoName}
                onChange={(e) => setDemoName(e.target.value)}
                placeholder="輸入暱稱"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={() => enterDemoMode(demoName.trim() || 'Ming')}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow-md shadow-emerald-200 transition cursor-pointer"
            >
              立即體驗共享行事曆
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
