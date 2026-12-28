import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  HeartPulse,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
  Terminal,
} from 'lucide-react';
import { useHubStore } from './hooks/useHubStore';
import { TreeCalApp } from './treecal/TreeCalApp';
import { OverviewView } from './components/OverviewView';
import { HealthView } from './components/HealthView';
import { PromptsView } from './components/PromptsView';
import { SettingsModal } from './components/SettingsModal';
import type { NavTab } from './types/hub';

const THEME_STORAGE_KEY = 'treecal_theme';

export function App() {
  const store = useHubStore();

  const [activeTab, setActiveTab] = useState<NavTab>('calendar');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved ? saved === 'dark' : true;
  });
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [preselectedSkill, setPreselectedSkill] = useState<string | null>(null);

  // Sync dark mode + iOS PWA status bar color
  useEffect(() => {
    const html = document.documentElement;
    const bgHex = darkMode ? '#0B1117' : '#F4F6F8';
    if (darkMode) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    document.body.style.backgroundColor = bgHex;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', bgHex);
    localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Layered Esc for Hub Settings Modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && settingsModalOpen) {
        setSettingsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsModalOpen]);

  const allNavItems: Array<{ id: NavTab; label: string; shortLabel: string; icon: React.ReactNode; ownerOnly?: boolean }> = [
    { id: 'calendar', label: '行事曆', shortLabel: '行事曆', icon: <Calendar className="h-5 w-5 shrink-0" /> },
    { id: 'overview', label: 'Bento 總覽', shortLabel: '總覽', icon: <LayoutGrid className="h-5 w-5 shrink-0" />, ownerOnly: true },
    { id: 'health', label: '健康監測', shortLabel: '健康', icon: <HeartPulse className="h-5 w-5 shrink-0" />, ownerOnly: true },
    { id: 'prompts', label: '指令快查表', shortLabel: '快查', icon: <Terminal className="h-5 w-5 shrink-0" />, ownerOnly: true },
  ];
  const navItems = allNavItems.filter((item) => !item.ownerOnly || store.isOwner);

  const healthMiniLabel = useMemo(() => {
    const g = store.latestGarmin;
    if (!g) return '健康遙測';
    const sleep = g.sleep_total_sec
      ? `${Math.floor(g.sleep_total_sec / 3600)}h ${Math.round((g.sleep_total_sec % 3600) / 60)}m`
      : '--';
    return `睡眠 ${sleep} · 心率 ${g.rhr_bpm ?? '--'} · 血氧 ${g.spo2_avg ?? '--'}%`;
  }, [store.latestGarmin]);

  const handleSendSkillToPrompt = (skillName: string) => {
    setPreselectedSkill(skillName);
    setActiveTab('prompts');
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-canvas-light text-slate-900 dark:bg-canvas-dark dark:text-slate-100">
      {/* Desktop Far-Left Slim 64px MingHub Module Rail */}
      <nav
        aria-label="MingHub 主導覽"
        className="no-print hidden w-16 shrink-0 flex-col items-center justify-between border-r border-divider-light bg-[#0B1117] py-3 text-slate-300 md:flex dark:border-divider-dark"
      >
        <div className="flex flex-col items-center gap-2">
          {/* Brand Emblem */}
          <button
            onClick={() => setActiveTab('calendar')}
            title="MingHub 個人中控台"
            className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-500"
          >
            <Calendar className="h-5 w-5" />
          </button>

          {/* 5 Core Modules */}
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                className={`group flex w-12 flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10px] font-medium transition ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom Utility Actions */}
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={() => setDarkMode((v) => !v)}
            title={darkMode ? '切換亮色模式' : '切換深色模式'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setSettingsModalOpen(true)}
            title="MingHub 中控台設定與連線"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </nav>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar for Non-Calendar Modules (Calendar uses full native TreeCal Header) */}
        {activeTab !== 'calendar' && (
          <header className="no-print safe-top flex h-14 shrink-0 items-center justify-between gap-2 border-b border-divider-light bg-surface-light px-4 dark:border-divider-dark dark:bg-surface-dark">
            <span className="truncate text-sm font-bold text-slate-900 md:text-base dark:text-slate-100">
              MingHub · {navItems.find((i) => i.id === activeTab)?.label}
            </span>
            <div className="flex items-center gap-1.5">
              {store.isOwner && activeTab !== 'health' && (
                <button
                  onClick={() => setActiveTab('health')}
                  className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-xs tabular-nums text-emerald-700 hover:bg-emerald-500/20 lg:inline-flex dark:text-emerald-300"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {healthMiniLabel}
                </button>
              )}
              <button
                onClick={() => setDarkMode((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-divider-light px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:hidden dark:border-divider-dark dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              <button
                onClick={() => setSettingsModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-divider-light px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-divider-dark dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">設定</span>
              </button>
            </div>
          </header>
        )}

        {/* Sync error banner */}
        {store.syncError && (
          <div className="no-print flex items-center justify-between border-b border-rose-500/30 bg-rose-500/10 px-4 py-1.5 text-xs text-rose-600 dark:text-rose-300">
            <span>{store.syncError}</span>
            <button onClick={() => store.setSyncError(null)} className="underline">
              關閉
            </button>
          </div>
        )}

        {/* Active Full-Power Module Workspace */}
        <main className="print-full min-h-0 flex-1 overflow-hidden">
          {activeTab === 'calendar' && (
            <TreeCalApp
              healthMiniLabel={store.isOwner ? healthMiniLabel : undefined}
              onOpenHealth={store.isOwner ? () => setActiveTab('health') : undefined}
            />
          )}

          {activeTab === 'overview' && store.isOwner && (
            <OverviewView
              calendars={store.calendars}
              events={store.events}
              latestGarmin={store.latestGarmin}
              latestCheckin={store.latestCheckin}
              aiSkills={store.aiSkills}
              personalSkills={store.personalSkills}
              promptTemplates={store.promptTemplates}
              onNavigate={setActiveTab}
              onEditEvent={() => setActiveTab('calendar')}
              onSendSkillToPrompt={handleSendSkillToPrompt}
            />
          )}

          {activeTab === 'health' && store.isOwner && (
            <HealthView
              garminDays={store.garminDays}
              checkins={store.checkins}
              settings={store.healthSettings}
              mode={store.isDemoMode ? 'demo' : 'live'}
              userEmail={store.user?.email ?? null}
              onSaveCheckin={store.saveCheckin}
              onUpdateSettings={store.saveHealthSettings}
              onResetDemo={store.resetHealthDemo}
              onOpenHubSettings={() => setSettingsModalOpen(true)}
            />
          )}

          {activeTab === 'prompts' && store.isOwner && (
            <PromptsView
              aiSkills={store.aiSkills}
              templates={store.promptTemplates}
              history={store.promptHistory}
              preselectedSkill={preselectedSkill}
              onClearPreselectedSkill={() => setPreselectedSkill(null)}
              onSaveTemplate={store.savePromptTemplate}
              onDeleteTemplate={store.deletePromptTemplate}
              onImportLocalSkills={store.importLocalSkills}
              onRecordCopy={store.recordPromptCopy}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar (Spacious 4-column grid) */}
        <nav className="no-print safe-bottom grid shrink-0 grid-cols-4 border-t border-divider-light bg-surface-light px-1 pt-1.5 md:hidden dark:border-divider-dark dark:bg-surface-dark">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* MingHub Central Settings Modal */}
      {settingsModalOpen && (
        <SettingsModal
          user={store.user}
          isDemoMode={store.isDemoMode}
          isFirebaseConfigured={store.isFirebaseConfigured}
          isOwner={store.isOwner}
          geminiApiKey={store.geminiApiKey}
          onSaveGeminiKey={store.setGeminiApiKey}
          onSignIn={async () => {
            await store.signInWithGoogle();
          }}
          onSignOut={async () => {
            await store.signOutGoogle();
          }}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
