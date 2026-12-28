import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Footprints,
  Moon,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import {
  computeFatLossAnalytics,
  computeHealthSnapshotAnalytics,
  evaluateBurnoutStatus,
  getOvernightRecharge,
  roundTo,
} from '../lib/analytics';
import type { GarminDaily, UserCheckin, UserSettings } from '../types/health';
import { QuickCheckinCard } from './QuickCheckinCard';

interface DashboardTabProps {
  garmin: GarminDaily[];
  checkins: UserCheckin[];
  settings: UserSettings;
  onSaveCheckin: (checkin: UserCheckin) => Promise<void>;
}

function formatHoursMinutes(totalSec?: number): string {
  if (!totalSec || totalSec <= 0) return '--';
  const mins = Math.round(totalSec / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatClock(iso?: string): string {
  if (!iso) return '--:--';
  const m = iso.match(/T(\d{2}:\d{2})/);
  return m ? m[1] : '--:--';
}

function formatFullSyncTime(iso?: string): string {
  if (!iso) return '尚未完成同步';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dt);
}

export function DashboardTab({
  garmin,
  checkins,
  settings,
  onSaveCheckin,
}: DashboardTabProps) {
  const sorted = [...garmin].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const prev = sorted.length >= 2 ? sorted[sorted.length - 2] : undefined;

  const burnout = evaluateBurnoutStatus(sorted, settings.baseline_days);
  const fatLoss = computeFatLossAnalytics(sorted, checkins, settings);
  const snapshotStats = computeHealthSnapshotAnalytics(sorted);
  const latestSnapshot = snapshotStats.latest;

  // Latest sleep record (prefer latest day with sleep data)
  const latestSleep =
    [...sorted].reverse().find((r) => (r.sleep_total_sec ?? 0) > 0 || r.sleep_score !== undefined) ??
    latest;
  const sleepTotal = latestSleep?.sleep_total_sec ?? 0;
  const deepPct =
    sleepTotal > 0 && latestSleep?.sleep_deep_sec !== undefined
      ? roundTo((latestSleep.sleep_deep_sec / sleepTotal) * 100, 1)
      : null;

  // Latest steps & yesterday stress (or latest day with stress)
  const latestStepsDay = [...sorted].reverse().find((r) => r.steps !== undefined) ?? latest;
  const stepsToday = latestStepsDay?.steps ?? null;
  const stepsPct =
    stepsToday !== null
      ? Math.min(100, roundTo((stepsToday / settings.daily_step_goal) * 100, 1))
      : 0;

  const yesterdayStressDay =
    prev?.stress_avg !== undefined
      ? prev
      : [...sorted].reverse().find((r) => r.stress_avg !== undefined);
  const morningBb = latest?.bb_morning ?? getOvernightRecharge(latest ?? ({} as GarminDaily));

  const levelStyles = {
    green: {
      border: 'border-emerald-400/40',
      badge: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40',
      bar: 'bg-emerald-400',
      icon: CheckCircle2,
      iconColor: 'text-emerald-300',
    },
    yellow: {
      border: 'border-amber-400/45',
      badge: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
      bar: 'bg-amber-400',
      icon: AlertTriangle,
      iconColor: 'text-amber-300',
    },
    red: {
      border: 'border-red-400/45',
      badge: 'bg-red-400/15 text-red-300 border-red-400/40',
      bar: 'bg-red-400',
      icon: ShieldAlert,
      iconColor: 'text-red-300',
    },
    unknown: {
      border: 'border-[#2A3240]',
      badge: 'bg-[#1E2530] text-[#94A3B8] border-[#2A3240]',
      bar: 'bg-[#64748B]',
      icon: Activity,
      iconColor: 'text-[#94A3B8]',
    },
  }[burnout.level];

  const StatusIcon = levelStyles.icon;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Burnout Traffic Light Hero Banner */}
      <section
        className={`relative bg-[#161B22] border ${levelStyles.border} rounded-2xl p-4 sm:p-5 overflow-hidden`}
      >
        <div className={`absolute inset-y-0 left-0 w-1.5 ${levelStyles.bar}`} />
        <div className="pl-2 sm:pl-3 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#11151C] border border-[#2A3240] flex items-center justify-center shrink-0 mt-0.5">
                <StatusIcon className={`w-5 h-5 ${levelStyles.iconColor}`} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${levelStyles.badge}`}
                  >
                    {burnout.title}
                  </span>
                  {burnout.date && (
                    <span className="text-xs text-[#94A3B8] font-mono tabular-nums">
                      基準日 {burnout.date}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#EDF2F7]/90 mt-1.5 leading-relaxed">
                  {burnout.summary}
                </p>
              </div>
            </div>
          </div>

          {/* 3 Signal Comparison Pills */}
          {burnout.signals.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {burnout.signals.map((sig) => {
                const sigStyle =
                  sig.status === 'severe'
                    ? 'border-red-400/40 bg-red-400/5'
                    : sig.status === 'warn'
                      ? 'border-amber-400/40 bg-amber-400/5'
                      : sig.status === 'ok'
                        ? 'border-emerald-400/25 bg-[#1E2530]/70'
                        : 'border-[#2A3240] bg-[#1E2530]/50';
                const valColor =
                  sig.status === 'severe'
                    ? 'text-red-300'
                    : sig.status === 'warn'
                      ? 'text-amber-300'
                      : sig.status === 'ok'
                        ? 'text-emerald-300'
                        : 'text-[#94A3B8]';

                return (
                  <div
                    key={sig.id}
                    className={`rounded-xl border ${sigStyle} px-3.5 py-2.5 space-y-1 min-w-0`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#94A3B8]">{sig.label}</span>
                      <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
                        {sig.baselineText}
                      </span>
                    </div>
                    <p className={`text-base font-bold font-mono tabular-nums ${valColor}`}>
                      {sig.currentText}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] leading-snug">{sig.message}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Actionable Daily Advice */}
          {burnout.actions.length > 0 && (
            <div className="bg-[#11151C] border border-[#2A3240] rounded-xl p-3 space-y-1.5">
              <p className="text-xs font-semibold text-teal-300">今日作息行動建議</p>
              <ul className="space-y-1 text-xs sm:text-sm text-[#EDF2F7]/90">
                {burnout.actions.map((act) => (
                  <li key={act} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-400 mt-1.5 shrink-0" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* 5-Second Quick Check-in Card */}
      <QuickCheckinCard
        checkins={checkins}
        lifestyleTags={settings.lifestyle_tags}
        latestWeightKg={fatLoss.latestWeightKg}
        onSaveCheckin={onSaveCheckin}
      />

      {/* Core KPI Asymmetric Grid */}
      <section className="grid grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] gap-4">
        {/* Card 1: Last Night Sleep */}
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#94A3B8]">
              <Moon className="w-4 h-4 text-sky-400" />
              <span>昨夜睡眠與深層比例</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
              {latestSleep?.date ?? '--'}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#EDF2F7]">
                {formatHoursMinutes(latestSleep?.sleep_total_sec)}
              </span>
              {latestSleep?.sleep_score !== undefined && (
                <span className="px-2 py-0.5 rounded-lg bg-sky-400/15 border border-sky-400/35 text-xs font-mono tabular-nums text-sky-300">
                  分數 {latestSleep.sleep_score}
                </span>
              )}
            </div>
            <span className="text-sm font-mono tabular-nums text-indigo-300">
              深層 {deepPct !== null ? `${deepPct}%` : '--'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <div className="bg-[#1E2530] rounded-xl px-2.5 py-2">
              <p className="text-[#94A3B8]">入睡 / 起床</p>
              <p className="font-mono tabular-nums text-[#EDF2F7] mt-0.5">
                {formatClock(latestSleep?.sleep_start_local)}–{formatClock(latestSleep?.sleep_end_local)}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl px-2.5 py-2">
              <p className="text-[#94A3B8]">深層睡眠</p>
              <p className="font-mono tabular-nums text-[#EDF2F7] mt-0.5">
                {latestSleep?.sleep_deep_sec !== undefined
                  ? `${Math.round(latestSleep.sleep_deep_sec / 60)} 分`
                  : '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl px-2.5 py-2">
              <p className="text-[#94A3B8]">REM 快速動眼</p>
              <p className="font-mono tabular-nums text-[#EDF2F7] mt-0.5">
                {latestSleep?.sleep_rem_sec !== undefined
                  ? `${Math.round(latestSleep.sleep_rem_sec / 60)} 分`
                  : '--'}
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: Morning Body Battery & Yesterday Stress */}
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#94A3B8]">
              <BatteryCharging className="w-4 h-4 text-emerald-400" />
              <span>晨間電量與昨日壓力</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
              Body Battery
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#1E2530] rounded-xl p-3">
              <p className="text-xs text-[#94A3B8]">晨間電量</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#EDF2F7] mt-1">
                {morningBb ?? '--'}
                <span className="text-xs font-normal text-[#94A3B8] ml-1">/ 100</span>
              </p>
              <p className="text-[11px] text-teal-300 font-mono tabular-nums mt-0.5">
                夜間充電 {latest?.bb_overnight_delta !== undefined ? `+${latest.bb_overnight_delta}` : '--'}
              </p>
            </div>

            <div className="bg-[#1E2530] rounded-xl p-3">
              <p className="text-xs text-[#94A3B8]">昨日平均壓力</p>
              <p
                className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                  (yesterdayStressDay?.stress_avg ?? 0) >= 40
                    ? 'text-amber-300'
                    : 'text-[#EDF2F7]'
                }`}
              >
                {yesterdayStressDay?.stress_avg ?? '--'}
                <span className="text-xs font-normal text-[#94A3B8] ml-1">pt</span>
              </p>
              <p className="text-[11px] text-[#94A3B8] font-mono tabular-nums mt-0.5">
                高壓{' '}
                {yesterdayStressDay?.stress_high_sec !== undefined
                  ? `${roundTo(yesterdayStressDay.stress_high_sec / 3600, 1)}h`
                  : '--'}
              </p>
            </div>
          </div>
        </div>

        {/* Card 3: Weight & Return-to-Run Progress */}
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#94A3B8]">
              <Scale className="w-4 h-4 text-teal-400" />
              <span>7 日平均體重與復跑進度</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-teal-300">
              目標 {settings.target_weight_kg} kg
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#EDF2F7]">
              {fatLoss.latestMa7Kg !== null ? `${fatLoss.latestMa7Kg} kg` : '--'}
            </span>
            <span className="text-xs sm:text-sm font-mono tabular-nums text-[#94A3B8]">
              {fatLoss.remainingToTargetKg !== null
                ? fatLoss.remainingToTargetKg <= 0
                  ? '已達成復跑體重目標'
                  : `距離目標還差 ${fatLoss.remainingToTargetKg} kg`
                : '尚無體重紀錄'}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-[#1E2530] overflow-hidden border border-[#2A3240]">
              <div
                className="h-full rounded-full bg-teal-400 transition-all duration-300"
                style={{ width: `${fatLoss.progressPct ?? 0}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8] font-mono tabular-nums">
              <span>已達成 {fatLoss.progressPct ?? 0}%</span>
              <span>
                {fatLoss.etaStatus === 'on_track' && fatLoss.estimatedGoalDate
                  ? `預估達標 ${fatLoss.estimatedGoalDate}`
                  : fatLoss.etaStatus === 'reached'
                    ? '可規劃恢復慢跑課表'
                    : '持續記錄以估算達標日'}
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Today's NEAT Steps & Calories */}
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#94A3B8]">
              <Footprints className="w-4 h-4 text-amber-300" />
              <span>今日步數（NEAT 進度）</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
              目標 {settings.daily_step_goal.toLocaleString()} 步
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#EDF2F7]">
              {stepsToday !== null ? stepsToday.toLocaleString() : '--'}
            </span>
            <span className="text-xs font-mono tabular-nums text-amber-300">
              達成率 {stepsPct}%
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-[#1E2530] overflow-hidden border border-[#2A3240]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  stepsPct >= 100 ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{ width: `${stepsPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8] font-mono tabular-nums">
              <span>活動消耗 {latestStepsDay?.calories_active ?? '--'} kcal</span>
              <span>基礎代謝 {latestStepsDay?.calories_bmr ?? '--'} kcal</span>
            </div>
          </div>
        </div>
      </section>

      {/* Latest Health Snapshot Telemetry Strip */}
      {latestSnapshot && (
        <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#EDF2F7]">
              <Activity className="w-4 h-4 text-teal-400" />
              <span>最新健康快報（{latestSnapshot.name}）</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
              {latestSnapshot.date} {latestSnapshot.timeLabel}
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-xs">
            <div className="bg-[#1E2530] rounded-xl px-3 py-2">
              <p className="text-[#94A3B8]">RMSSD</p>
              <p className="font-mono tabular-nums text-sm font-bold text-teal-300 mt-0.5">
                {latestSnapshot.rmssd_ms !== undefined ? `${latestSnapshot.rmssd_ms} ms` : '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl px-3 py-2">
              <p className="text-[#94A3B8]">SDRR</p>
              <p className="font-mono tabular-nums text-sm font-bold text-sky-300 mt-0.5">
                {latestSnapshot.sdrr_ms !== undefined ? `${latestSnapshot.sdrr_ms} ms` : '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl px-3 py-2">
              <p className="text-[#94A3B8]">平均心率</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7] mt-0.5">
                {latestSnapshot.hr_avg !== undefined ? `${latestSnapshot.hr_avg} bpm` : '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl px-3 py-2">
              <p className="text-[#94A3B8]">快報壓力</p>
              <p className="font-mono tabular-nums text-sm font-bold text-amber-300 mt-0.5">
                {latestSnapshot.stress_avg ?? '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl px-3 py-2">
              <p className="text-[#94A3B8]">呼吸速率</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7] mt-0.5">
                {latestSnapshot.respiration_avg !== undefined ? `${latestSnapshot.respiration_avg}/分` : '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl px-3 py-2">
              <p className="text-[#94A3B8]">血氧 SpO2</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7] mt-0.5">
                {latestSnapshot.spo2_avg !== undefined ? `${latestSnapshot.spo2_avg}%` : '--'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Sync Freshness Footer */}
      <footer className="bg-[#11151C] border border-[#2A3240] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span className="font-mono tabular-nums">
            資料最後同步：{formatFullSyncTime(settings.last_sync_at ?? latest?.synced_at)}
          </span>
        </div>
        <span className="text-[#64748B] truncate">
          {settings.last_sync_summary ?? '每日 08:00 / 14:00 / 22:30 自動同步'}
        </span>
      </footer>
    </div>
  );
}
