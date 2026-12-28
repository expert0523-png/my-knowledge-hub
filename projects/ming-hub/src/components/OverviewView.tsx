import React, { useMemo } from 'react';
import { format, isSameDay, parseISO } from 'date-fns';
import {
  Activity,
  ArrowRight,
  Calendar,
  HeartPulse,
  Moon,
  Puzzle,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type {
  AiSkill,
  CalendarEvent,
  GarminDaily,
  NavTab,
  PersonalSkill,
  PromptTemplate,
  SharedCalendar,
  UserCheckin,
} from '../types/hub';

interface OverviewViewProps {
  calendars: SharedCalendar[];
  events: CalendarEvent[];
  latestGarmin: GarminDaily | null;
  latestCheckin: UserCheckin | null;
  aiSkills: AiSkill[];
  personalSkills: PersonalSkill[];
  promptTemplates: PromptTemplate[];
  onNavigate: (tab: NavTab) => void;
  onEditEvent: (ev: CalendarEvent) => void;
  onSendSkillToPrompt: (skillName: string) => void;
}

function formatSleepHours(sec?: number): string {
  if (!sec) return '--';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  calendars,
  events,
  latestGarmin,
  latestCheckin,
  aiSkills,
  personalSkills,
  promptTemplates,
  onNavigate,
  onEditEvent,
  onSendSkillToPrompt,
}) => {
  const today = new Date();
  const calColorMap = useMemo(() => {
    const map = new Map<string, string>();
    calendars.forEach((c) => map.set(c.id, c.color));
    return map;
  }, [calendars]);

  const todayEvents = useMemo(
    () =>
      events
        .filter((e) => isSameDay(parseISO(e.startAt), today))
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [events]
  );

  const activeProjects = useMemo(
    () => personalSkills.filter((p) => p.status !== 'completed').slice(0, 4),
    [personalSkills]
  );

  const favSkills = useMemo(() => aiSkills.filter((s) => s.favorite).slice(0, 5), [aiSkills]);

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-[1400px] space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Bento 總覽指揮台
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {format(today, 'yyyy年 M月 d日')} · 一頁掌握今日行程、Garmin 生理狀態與常用 AI 工作流
            </p>
          </div>
          <button
            onClick={() => onNavigate('prompts')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 active:translate-y-[1px]"
          >
            <Terminal className="h-3.5 w-3.5" /> 開啟指令產生器
          </button>
        </div>

        {/* Row 1: Asymmetric 7 + 5 Bento Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Today's Agenda (7 cols) */}
          <section className="flex min-w-0 flex-col rounded-2xl border border-divider-light bg-surface-light p-4 shadow-sm lg:col-span-7 dark:border-divider-dark dark:bg-surface-dark">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-emerald-500" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  今日行程（{todayEvents.length}）
                </h2>
              </div>
              <button
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                進入完整行事曆 <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            {todayEvents.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-divider-light py-8 text-xs text-slate-500 dark:border-divider-dark">
                今日尚無排定行程，適合深度專注
              </div>
            ) : (
              <div className="space-y-2">
                {todayEvents.map((ev) => (
                  <button
                    key={ev.id}
                    onClick={() => onEditEvent(ev)}
                    className="flex w-full items-center gap-3 rounded-xl border border-divider-light bg-panel-light px-3.5 py-2.5 text-left transition hover:border-emerald-500/50 dark:border-divider-dark dark:bg-panel-dark"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: calColorMap.get(ev.calendarId) || '#10b981' }}
                    />
                    <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {ev.allDay ? '全天' : format(parseISO(ev.startAt), 'HH:mm')}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ev.title}
                    </span>
                    {ev.location && (
                      <span className="hidden shrink-0 text-xs text-slate-400 sm:inline">
                        {ev.location}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Latest Health Vitals (5 cols) */}
          <section className="flex min-w-0 flex-col rounded-2xl border border-divider-light bg-surface-light p-4 shadow-sm lg:col-span-5 dark:border-divider-dark dark:bg-surface-dark">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HeartPulse className="h-4 w-4 text-rose-500" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  最新生理遙測
                </h2>
              </div>
              <button
                onClick={() => onNavigate('health')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                VitalPulse 詳情 <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-divider-light bg-panel-light p-3 dark:border-divider-dark dark:bg-panel-dark">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Moon className="h-3.5 w-3.5 text-indigo-400" /> 睡眠時數 / 評分
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatSleepHours(latestGarmin?.sleep_total_sec)}
                </div>
                <div className="text-[11px] text-indigo-600 dark:text-indigo-400">
                  評分 {latestGarmin?.sleep_score ?? '--'}
                </div>
              </div>

              <div className="rounded-xl border border-divider-light bg-panel-light p-3 dark:border-divider-dark dark:bg-panel-dark">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <HeartPulse className="h-3.5 w-3.5 text-rose-400" /> 靜息心率 / 體重
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {latestGarmin?.rhr_bpm ?? '--'} <span className="text-xs font-normal">bpm</span>
                </div>
                <div className="font-mono text-[11px] tabular-nums text-rose-600 dark:text-rose-400">
                  {latestCheckin?.weight_kg ?? latestGarmin?.weight_kg
                    ? `體重 ${(latestCheckin?.weight_kg ?? latestGarmin?.weight_kg)?.toFixed(1)} kg`
                    : '尚未紀錄體重'}
                </div>
              </div>

              <div className="rounded-xl border border-divider-light bg-panel-light p-3 dark:border-divider-dark dark:bg-panel-dark">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Activity className="h-3.5 w-3.5 text-sky-400" /> 血氧 SpO2
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {latestGarmin?.spo2_avg ? `${latestGarmin.spo2_avg}%` : '--'}
                </div>
                <div className="text-[11px] text-sky-600 dark:text-sky-400">
                  HRV {latestGarmin?.hrv_overnight_ms ?? '--'} ms
                </div>
              </div>

              <div className="rounded-xl border border-divider-light bg-panel-light p-3 dark:border-divider-dark dark:bg-panel-dark">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">今日步數 / 壓力</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {latestGarmin?.steps?.toLocaleString() ?? '--'}
                </div>
                <div className="text-[11px] text-amber-600 dark:text-amber-400">
                  平均壓力 {latestGarmin?.stress_avg ?? '--'}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Row 2: Asymmetric 5 + 7 Bento Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Active Personal Skills / Projects (5 cols) */}
          <section className="min-w-0 rounded-2xl border border-divider-light bg-surface-light p-4 shadow-sm lg:col-span-5 dark:border-divider-dark dark:bg-surface-dark">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Puzzle className="h-4 w-4 text-emerald-500" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  進行中個人技能與專案
                </h2>
              </div>
              <button
                onClick={() => onNavigate('prompts')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                指令快查表 <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="space-y-3">
              {activeProjects.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-divider-light bg-panel-light p-3 dark:border-divider-dark dark:bg-panel-dark"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {p.title}
                    </span>
                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {p.progress}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                  <p className="mt-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    下一步：{p.nextMilestone}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Favorite AI Skills & Prompt Shortcuts (7 cols) */}
          <section className="min-w-0 rounded-2xl border border-divider-light bg-surface-light p-4 shadow-sm lg:col-span-7 dark:border-divider-dark dark:bg-surface-dark">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-500" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  常用 AI Skills 與指令模板捷徑
                </h2>
              </div>
              <button
                onClick={() => onNavigate('prompts')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                前往產生器 <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              {favSkills.map((s) => (
                <button
                  key={s.id}
                  onClick={() => onSendSkillToPrompt(s.name)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-xs font-medium text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                >
                  {s.name}
                  <ArrowRight className="h-3 w-3" />
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {promptTemplates.slice(0, 4).map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => onNavigate('prompts')}
                  className="rounded-xl border border-divider-light bg-panel-light p-3 text-left transition hover:border-emerald-500/50 dark:border-divider-dark dark:bg-panel-dark"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tpl.title}
                    </span>
                    <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {tpl.command === 'none' ? '一般' : tpl.command}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {tpl.goal}
                  </p>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
