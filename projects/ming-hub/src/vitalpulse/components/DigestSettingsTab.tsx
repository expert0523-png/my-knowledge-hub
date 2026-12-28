import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  ExternalLink,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  X,
} from 'lucide-react';
import { buildWeeklyDigest, formatDigestMarkdown } from '../lib/analytics';
import { allowedEmail, isFirebaseConfigured } from '../lib/firebase';
import {
  DEFAULT_LIFESTYLE_TAGS,
  type DataMode,
  type GarminDaily,
  type UserCheckin,
  type UserSettings,
} from '../types/health';

interface DigestSettingsTabProps {
  garmin: GarminDaily[];
  checkins: UserCheckin[];
  settings: UserSettings;
  mode: DataMode;
  userEmail: string | null;
  onUpdateSettings: (settings: UserSettings) => Promise<void>;
  onResetDemo: () => void;
  onSwitchToAuth: () => void;
}

export function DigestSettingsTab({
  garmin,
  checkins,
  settings,
  mode,
  userEmail,
  onUpdateSettings,
  onResetDemo,
  onSwitchToAuth,
}: DigestSettingsTabProps) {
  const digest = useMemo(
    () => buildWeeklyDigest(garmin, checkins, settings),
    [garmin, checkins, settings]
  );
  const markdownText = useMemo(() => formatDigestMarkdown(digest), [digest]);

  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Settings form state
  const [targetWeight, setTargetWeight] = useState(String(settings.target_weight_kg));
  const [stepGoal, setStepGoal] = useState(String(settings.daily_step_goal));
  const [baselineDays, setBaselineDays] = useState(String(settings.baseline_days));
  const [tags, setTags] = useState<string[]>(settings.lifestyle_tags);
  const [newTagInput, setNewTagInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    setTargetWeight(String(settings.target_weight_kg));
    setStepGoal(String(settings.daily_step_goal));
    setBaselineDays(String(settings.baseline_days));
    setTags(settings.lifestyle_tags);
  }, [settings]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShowPreview(true);
    }
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim();
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    if (tags.length <= 1) return;
    setTags((prev) => prev.filter((t) => t !== tag));
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setSettingsSaved(false);
    setSettingsError(null);
    try {
      const tw = Number.parseFloat(targetWeight);
      const sg = Number.parseInt(stepGoal, 10);
      const bd = Number.parseInt(baselineDays, 10);
      if (!Number.isFinite(tw) || tw < 35 || tw > 180) {
        throw new Error('復跑目標體重需介於 35 ~ 180 kg');
      }
      if (!Number.isFinite(sg) || sg < 1000 || sg > 30000) {
        throw new Error('每日步數目標需介於 1,000 ~ 30,000 步');
      }
      if (!Number.isFinite(bd) || bd < 7 || bd > 90) {
        throw new Error('滾動基線天數需介於 7 ~ 90 天');
      }
      await onUpdateSettings({
        ...settings,
        target_weight_kg: tw,
        daily_step_goal: sg,
        baseline_days: bd,
        lifestyle_tags: tags,
      });
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : '儲存設定失敗');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Weekly Digest Section */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#EDF2F7] flex items-center gap-2">
              <FileText className="w-5 h-5 text-teal-400" />
              本週 vs. 上週健康週報
            </h2>
            <p className="text-xs text-[#94A3B8] font-mono tabular-nums mt-0.5">
              本週 {digest.thisWeekStart ?? '--'} ~ {digest.thisWeekEnd ?? '--'} ｜ 對照{' '}
              {digest.prevWeekStart ?? '--'} ~ {digest.prevWeekEnd ?? '--'}
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              複製內容已自動打包「專家分析 Prompt ＋ 去識別化雙週對照、逐日明細與睡眠歸因」（不含 Email 與個人備註），可直接貼進 Google AI Studio 深度諮詢。
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="min-h-[44px] px-4 rounded-xl bg-teal-400/20 hover:bg-teal-400/30 border border-teal-400/50 text-teal-200 text-xs sm:text-sm font-semibold flex items-center gap-2 transition active:scale-[0.98]"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              {copied ? '已複製 Prompt＋週報' : '一鍵複製 AI Studio 分析 Prompt'}
            </button>
            <a
              href="https://aistudio.google.com/prompts/new_chat"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3.5 rounded-xl bg-[#1E2530] hover:bg-[#27303E] border border-[#2A3240] text-xs font-medium text-[#EDF2F7] flex items-center gap-1.5 transition"
            >
              <span>開啟 AI Studio</span>
              <ExternalLink className="w-3.5 h-3.5 text-teal-300" />
            </a>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="min-h-[44px] px-3 rounded-xl bg-[#1E2530] hover:bg-[#27303E] border border-[#2A3240] text-xs text-[#94A3B8] hover:text-[#EDF2F7] transition"
            >
              {showPreview ? '隱藏預覽' : '預覽 Prompt'}
            </button>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="overflow-x-auto rounded-xl border border-[#2A3240]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-[#1E2530] text-[#94A3B8]">
              <tr>
                <th className="py-2.5 px-3 font-medium">關鍵指標</th>
                <th className="py-2.5 px-3 font-medium text-right">本週平均</th>
                <th className="py-2.5 px-3 font-medium text-right">上週平均</th>
                <th className="py-2.5 px-3 font-medium text-right">週變化</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A3240] font-mono tabular-nums">
              {digest.metrics.map((m) => {
                let deltaColor = 'text-[#94A3B8]';
                if (m.delta !== null && m.delta !== 0 && m.higherIsBetter !== null) {
                  const good = m.higherIsBetter ? m.delta > 0 : m.delta < 0;
                  deltaColor = good ? 'text-emerald-300' : 'text-amber-300';
                }
                return (
                  <tr key={m.label} className="hover:bg-[#1E2530]/40">
                    <td className="py-2.5 px-3 font-sans text-[#EDF2F7]">{m.label}</td>
                    <td className="py-2.5 px-3 text-right text-[#EDF2F7]">
                      {m.thisWeek !== null ? `${m.thisWeek} ${m.unit}` : '--'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#94A3B8]">
                      {m.prevWeek !== null ? `${m.prevWeek} ${m.unit}` : '--'}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-semibold ${deltaColor}`}>
                      {m.delta !== null ? `${m.delta > 0 ? `+${m.delta}` : m.delta} ${m.unit}` : '--'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Anomaly Days */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-[#1E2530]/70 border border-[#2A3240] rounded-xl p-3.5 space-y-2">
            <h3 className="text-xs font-semibold text-[#EDF2F7]">本週生理異常日清單</h3>
            {digest.anomalies.length === 0 ? (
              <p className="text-xs text-emerald-300">本週無異常日，各項生理恢復節奏穩定。</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {digest.anomalies.map((a) => (
                  <li key={a.date} className="flex items-start gap-2">
                    <span className="font-mono tabular-nums text-amber-300 shrink-0">{a.date}</span>
                    <span className="text-[#94A3B8]">{a.reasons.join('、')}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-[#1E2530]/70 border border-[#2A3240] rounded-xl p-3.5 space-y-2">
            <h3 className="text-xs font-semibold text-[#EDF2F7]">本週飲食與標籤摘要</h3>
            <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
              飲食達標 {digest.dietCounts.飲食達標} 天 · 普通 {digest.dietCounts.普通} 天 · 外食爆卡{' '}
              {digest.dietCounts.外食爆卡} 天
            </p>
            <div className="flex flex-wrap gap-1.5">
              {digest.tagCounts.length === 0 ? (
                <span className="text-xs text-[#64748B]">本週尚無生活標籤紀錄</span>
              ) : (
                digest.tagCounts.map((t) => (
                  <span
                    key={t.tag}
                    className="px-2 py-0.5 rounded-lg bg-[#11151C] border border-[#2A3240] text-[11px] text-[#EDF2F7] font-mono tabular-nums"
                  >
                    {t.tag} ×{t.count}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {showPreview && (
          <pre className="bg-[#0E1116] border border-[#2A3240] rounded-xl p-3.5 text-xs text-[#94A3B8] font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {markdownText}
          </pre>
        )}
      </section>

      {/* User Settings Form */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#EDF2F7] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-teal-400" />
            個人目標與追蹤設定
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            設定值將寫入 Firestore <code className="font-mono">user_settings/profile</code>（Demo 模式則存於本機）
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5 min-w-0">
            <label htmlFor="set-target-weight" className="block text-xs text-[#94A3B8]">
              復跑目標體重 (kg)
            </label>
            <input
              id="set-target-weight"
              type="number"
              step="0.5"
              value={targetWeight}
              onChange={(e) => setTargetWeight(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] focus:border-teal-400 focus:outline-none font-mono tabular-nums text-sm text-[#EDF2F7]"
            />
          </div>

          <div className="space-y-1.5 min-w-0">
            <label htmlFor="set-step-goal" className="block text-xs text-[#94A3B8]">
              每日步數目標 (步)
            </label>
            <input
              id="set-step-goal"
              type="number"
              step="500"
              value={stepGoal}
              onChange={(e) => setStepGoal(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] focus:border-teal-400 focus:outline-none font-mono tabular-nums text-sm text-[#EDF2F7]"
            />
          </div>

          <div className="space-y-1.5 min-w-0">
            <label htmlFor="set-baseline-days" className="block text-xs text-[#94A3B8]">
              滾動基線天數 (預設 30)
            </label>
            <input
              id="set-baseline-days"
              type="number"
              min={7}
              max={90}
              value={baselineDays}
              onChange={(e) => setBaselineDays(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] focus:border-teal-400 focus:outline-none font-mono tabular-nums text-sm text-[#EDF2F7]"
            />
          </div>
        </div>

        {/* Custom Lifestyle Tags Manager */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#94A3B8]">自訂生活行為標籤清單</span>
            <button
              type="button"
              onClick={() => setTags([...DEFAULT_LIFESTYLE_TAGS])}
              className="text-xs text-teal-300 hover:underline"
            >
              恢復預設標籤
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1E2530] border border-[#2A3240] text-xs text-[#EDF2F7]"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  aria-label={`移除標籤 ${tag}`}
                  className="text-[#94A3B8] hover:text-red-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="新增自訂標籤（例如：泡熱水澡、補充鎂）"
              className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] focus:border-teal-400 focus:outline-none text-xs sm:text-sm text-[#EDF2F7]"
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#1E2530] hover:bg-[#27303E] border border-[#2A3240] text-xs font-medium text-[#EDF2F7] flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-teal-400" />
              新增
            </button>
          </div>
        </div>

        {settingsError && (
          <p className="text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-xl px-3 py-2">
            {settingsError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={savingSettings}
            onClick={() => void handleSaveSettings()}
            className="min-h-[44px] px-5 rounded-xl bg-teal-400/20 hover:bg-teal-400/30 border border-teal-400/50 text-teal-200 font-semibold text-sm flex items-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
          >
            {settingsSaved ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
            {savingSettings ? '儲存中...' : settingsSaved ? '設定已儲存' : '儲存個人設定'}
          </button>
        </div>
      </section>

      {/* Mode & Data Source Info */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-bold text-[#EDF2F7] flex items-center gap-2">
          <Database className="w-4 h-4 text-sky-400" />
          模擬模式 / 真實資料切換說明
        </h2>
        <div className="text-xs text-[#94A3B8] space-y-2 leading-relaxed">
          <p>
            目前執行模式：
            <strong className="text-[#EDF2F7] ml-1">
              {mode === 'demo' ? 'Demo 預覽模式（60 天高壓上班族模擬數據，儲存於本機 localStorage）' : `Live 雲端模式（Firebase Firestore · ${userEmail ?? ''}）`}
            </strong>
          </p>
          <p>
            若要切換至真實 Garmin + Firebase 雲端資料，請依 <code className="font-mono text-teal-300">SETUP_GUIDE.md</code> 建立 Firebase Spark 免費專案、將 Web Config 填入 <code className="font-mono text-teal-300">/web/.env.local</code>，並於 <code className="font-mono text-teal-300">firestore.rules</code> 設定授權 Email（目前前端檢查設定：<code className="font-mono">{allowedEmail || '尚未指定 VITE_ALLOWED_EMAIL'}</code>）。
          </p>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {mode === 'demo' && (
            <button
              type="button"
              onClick={onResetDemo}
              className="min-h-[42px] px-4 rounded-xl bg-[#1E2530] hover:bg-[#27303E] border border-[#2A3240] text-xs font-medium text-[#EDF2F7] flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              重置 Demo 模擬打卡資料
            </button>
          )}
          {mode === 'demo' && isFirebaseConfigured && (
            <button
              type="button"
              onClick={onSwitchToAuth}
              className="min-h-[42px] px-4 rounded-xl bg-teal-400/15 hover:bg-teal-400/25 border border-teal-400/40 text-xs font-medium text-teal-200"
            >
              切換至 Google 雲端登入
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
