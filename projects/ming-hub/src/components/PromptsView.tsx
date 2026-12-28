import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Plus,
  Search,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AiSkill,
  NavTab,
  PromptHistoryItem,
  PromptTemplate,
  SlashCommandId,
} from '../types/hub';

interface PromptsViewProps {
  aiSkills: AiSkill[];
  templates: PromptTemplate[];
  history: PromptHistoryItem[];
  preselectedSkill: string | null;
  onClearPreselectedSkill: () => void;
  onSaveTemplate: (
    tpl: Omit<PromptTemplate, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onImportLocalSkills: (incoming: AiSkill[]) => Promise<void>;
  onRecordCopy: (
    item: Omit<PromptHistoryItem, 'id' | 'createdAt'>,
    templateId?: string
  ) => Promise<void>;
}

interface SlashCheatItem {
  cmd: string;
  group: '需求與規劃' | '開發與除錯' | '驗證與維運';
  when: string;
  example: string;
}

const SLASH_CHEATSHEET: SlashCheatItem[] = [
  {
    cmd: '/grill-me',
    group: '需求與規劃',
    when: '想法還模糊、怕漏掉邊界條件，先讓 AI 深度訪談收斂規格',
    example: '/grill-me 我想做一個個人記帳與訂閱追蹤網頁，幫我釐清資料結構與畫面',
  },
  {
    cmd: '/plan',
    group: '需求與規劃',
    when: '既有專案要加中大型功能或重構，先看完整計畫再動工',
    example: '/plan 幫我把健康監測的血壓匯出 CSV 功能規劃好，確認後再修改程式碼',
  },
  {
    cmd: '/teamwork',
    group: '開發與除錯',
    when: '大型多模組新功能需要多代理並行分工（較耗 Token，但速度快）',
    example: '/teamwork 依照 SITE.md 與 DESIGN.md 同步建置前端 UI、Firebase 資料層與 QA 檢查',
  },
  {
    cmd: '/boost',
    group: '開發與除錯',
    when: '遇到棘手架構難題或難查 Bug，開啟深度思考與嚴謹驗證',
    example: '/boost 幫我排查 iOS Safari PWA 頂部狀態列變模糊與 100dvh 裁切問題',
  },
  {
    cmd: '/goal',
    group: '開發與除錯',
    when: '長任務希望代理持續迭代，直到 build 與所有測試全過才停下',
    example: '/goal 完成這批功能實作並持續修復直到 tsc、unit test 與 vite build 全數通過',
  },
  {
    cmd: '/browser',
    group: '驗證與維運',
    when: '上線前後自動開啟瀏覽器檢查 Desktop / iPad / iPhone 跑版與錯誤',
    example: '/browser 幫我檢查預覽網址在 1440px、820px、393px 是否有跑版或 console 錯誤',
  },
  {
    cmd: '/learn',
    group: '驗證與維運',
    when: '剛糾正完偏好或解決踩雷設定，永久寫進 Skill 讓以後都記住',
    example: '/learn 把這次確認的 Firebase Preview Channel 測試流程寫進 web-app-preferences',
  },
  {
    cmd: '/compact',
    group: '驗證與維運',
    when: '對話變很長、想壓縮上下文並釋放視窗空間時使用',
    example: '/compact',
  },
  {
    cmd: '/schedule',
    group: '驗證與維運',
    when: '需要設定一次性倒數提醒或定期自動執行的排程任務',
    example: '/schedule 每天晚上 22:00 幫我檢查 Garmin 同步狀態是否正常',
  },
];

const GROUP_BADGE: Record<SlashCheatItem['group'], string> = {
  需求與規劃: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  開發與除錯: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  驗證與維運: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
};

export const PromptsView: React.FC<PromptsViewProps> = ({
  aiSkills,
  templates,
  preselectedSkill,
  onClearPreselectedSkill,
  onSaveTemplate,
  onDeleteTemplate,
  onImportLocalSkills,
  onRecordCopy,
}) => {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCmd, setNewCmd] = useState<SlashCommandId>('/plan');
  const [newBody, setNewBody] = useState('');

  const handleSyncLocalSkills = async () => {
    try {
      const res = await fetch('/local-skills-export.json');
      if (!res.ok) throw new Error('請先於本機執行 npm run sync-skills');
      const data = (await res.json()) as { skills?: AiSkill[] };
      if (!data.skills?.length) throw new Error('匯出檔內沒有技能項目');
      await onImportLocalSkills(data.skills);
      setSyncNotice(`已同步 ${data.skills.length} 個本機 Skills`);
      setTimeout(() => setSyncNotice(null), 3000);
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : '同步失敗');
      setTimeout(() => setSyncNotice(null), 3000);
    }
  };

  const handleCopy = async (id: string, text: string, templateId?: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    if (templateId) {
      await onRecordCopy(
        { command: 'none', skillNames: [], preview: text.slice(0, 120), mode: 'structured' },
        templateId
      );
    }
  };

  const q = search.trim().toLowerCase();

  const filteredSlash = useMemo(() => {
    if (!q) return SLASH_CHEATSHEET;
    return SLASH_CHEATSHEET.filter(
      (item) =>
        item.cmd.toLowerCase().includes(q) ||
        item.when.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q) ||
        item.group.includes(q)
    );
  }, [q]);

  const featuredSkills = useMemo(() => {
    const base = aiSkills.filter(
      (s) => s.favorite || s.name === preselectedSkill || s.source === '個人自訂'
    );
    const list = base.length > 0 ? base : aiSkills.slice(0, 8);
    if (!q) return list;
    return aiSkills.filter(
      (s) => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    );
  }, [aiSkills, preselectedSkill, q]);

  const filteredTemplates = useMemo(() => {
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.goal.toLowerCase().includes(q) ||
        t.command.toLowerCase().includes(q)
    );
  }, [templates, q]);

  const handleAddSnippet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    await onSaveTemplate({
      title: newTitle.trim(),
      command: newCmd,
      skillNames: [],
      goal: newBody.trim(),
      context: '',
      constraints: '',
      expectedOutput: '',
      usageCount: 0,
    });
    setNewTitle('');
    setNewBody('');
    setShowAddModal(false);
  };

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-[1400px] space-y-6">
        {/* Header + Instant Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              指令與 Skill 快查表
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              忘記斜線指令或 Skill 名稱時瞄一眼、點一下直接複製貼到 Antigravity 就能用
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="快搜指令、用途或 Skill..."
              className="w-full rounded-xl border border-divider-light bg-surface-light py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-divider-dark dark:bg-surface-dark dark:text-slate-100"
            />
          </div>
        </div>

        {/* Highlight banner if navigated from Skill Board */}
        {preselectedSkill && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs">
            <span className="text-emerald-700 dark:text-emerald-300">
              已從 Skill 看板帶入：<strong className="font-mono">{preselectedSkill}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  handleCopy('preselected', `請套用 ${preselectedSkill} skill：`)
                }
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {copiedId === 'preselected' ? (
                  <>
                    <Check className="h-3 w-3" /> 已複製
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> 複製呼叫句
                  </>
                )}
              </button>
              <button
                onClick={onClearPreselectedSkill}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Antigravity Slash Commands Cheat Sheet */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Antigravity 斜線指令速查（點一下複製）
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredSlash.map((item) => {
              const cmdKey = `cmd-${item.cmd}`;
              const exKey = `ex-${item.cmd}`;
              return (
                <div
                  key={item.cmd}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border border-divider-light bg-surface-light p-4 transition hover:border-emerald-500/50 dark:border-divider-dark dark:bg-surface-dark"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        {item.cmd}
                      </code>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${GROUP_BADGE[item.group]}`}
                      >
                        {item.group}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {item.when}
                    </p>
                    <p className="mt-2 rounded-lg bg-panel-light px-2.5 py-1.5 font-mono text-[11px] text-slate-500 dark:bg-panel-dark dark:text-slate-400">
                      {item.example}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleCopy(cmdKey, `${item.cmd} `)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 active:translate-y-[1px]"
                    >
                      {copiedId === cmdKey ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> 已複製
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> 複製 {item.cmd}
                        </>
                      )}
                    </button>
                    {item.example !== item.cmd && (
                      <button
                        onClick={() => handleCopy(exKey, item.example)}
                        className="inline-flex items-center gap-1 rounded-lg border border-divider-light px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-divider-dark dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {copiedId === exKey ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          '複製範例'
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Favorite & All Skills Quick-Copy Strip */}
        <section className="rounded-2xl border border-divider-light bg-surface-light p-4 dark:border-divider-dark dark:bg-surface-dark">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Skills 速查（共 {aiSkills.length} 個，點擊複製呼叫句）
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {syncNotice && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {syncNotice}
                </span>
              )}
              <button
                onClick={handleSyncLocalSkills}
                className="inline-flex items-center gap-1 rounded-lg border border-divider-light px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-divider-dark dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Download className="h-3 w-3" /> 同步本機 Skills
              </button>
              <button
                onClick={() => setShowAllSkills((v) => !v)}
                className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                {showAllSkills ? '僅顯示常用' : `展開全部 (${aiSkills.length})`}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(q ? featuredSkills : showAllSkills ? aiSkills : featuredSkills.slice(0, 6)).map((s) => {
              const key = `skill-${s.id}`;
              return (
                <button
                  key={s.id}
                  onClick={() => handleCopy(key, `請套用 ${s.name} skill：`)}
                  className="flex min-w-0 items-start justify-between gap-2 rounded-xl border border-divider-light bg-panel-light p-3 text-left transition hover:border-emerald-500/50 dark:border-divider-dark dark:bg-panel-dark"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {s.name}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {s.description}
                    </p>
                  </div>
                  <span className="mt-0.5 shrink-0 text-slate-400">
                    {copiedId === key ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 3: Personal Saved One-Click Snippets (Cloud Synced) */}
        <section className="rounded-2xl border border-divider-light bg-surface-light p-4 dark:border-divider-dark dark:bg-surface-dark">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                我的常用指令盒（雲端同步）
              </h2>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" /> 新增常用句
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {filteredTemplates.map((tpl) => {
              const fullText = `${tpl.command !== 'none' ? `${tpl.command} ` : ''}${tpl.goal}`;
              const key = `tpl-${tpl.id}`;
              return (
                <div
                  key={tpl.id}
                  className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-divider-light bg-panel-light p-3.5 dark:border-divider-dark dark:bg-panel-dark"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {tpl.title}
                      </span>
                      {tpl.command !== 'none' && (
                        <code className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                          {tpl.command}
                        </code>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {fullText}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => handleCopy(key, fullText, tpl.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      {copiedId === key ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> 複製
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => onDeleteTemplate(tpl.id)}
                      title="刪除"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Add Custom Snippet Modal */}
        {showAddModal && (
          <div
            onClick={() => setShowAddModal(false)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4"
          >
            <form
              onSubmit={handleAddSnippet}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md space-y-3 rounded-2xl border border-divider-light bg-surface-light p-5 pb-6 shadow-2xl dark:border-divider-dark dark:bg-surface-dark"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  新增常用指令句
                </h2>
                <button type="button" onClick={() => setShowAddModal(false)}>
                  <X className="h-4 w-4 text-slate-500" />
                </button>
              </div>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="名稱（例如：同步專案到知識庫）"
                className="w-full rounded-xl border border-divider-light bg-panel-light px-3 py-2 text-xs dark:border-divider-dark dark:bg-panel-dark"
              />
              <select
                value={newCmd}
                onChange={(e) => setNewCmd(e.target.value as SlashCommandId)}
                className="w-full rounded-xl border border-divider-light bg-panel-light px-3 py-2 font-mono text-xs dark:border-divider-dark dark:bg-panel-dark"
              >
                <option value="none">不加斜線指令</option>
                <option value="/grill-me">/grill-me</option>
                <option value="/plan">/plan</option>
                <option value="/boost">/boost</option>
                <option value="/goal">/goal</option>
                <option value="/browser">/browser</option>
                <option value="/learn">/learn</option>
              </select>
              <textarea
                required
                rows={3}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="完整指令內容..."
                className="w-full rounded-xl border border-divider-light bg-panel-light px-3 py-2 text-xs dark:border-divider-dark dark:bg-panel-dark"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                儲存至常用指令盒
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
