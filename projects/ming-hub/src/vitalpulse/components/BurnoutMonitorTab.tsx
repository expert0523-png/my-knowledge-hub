import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Flame, HeartPulse } from 'lucide-react';
import { computeBurnoutAnalytics, computeHealthSnapshotAnalytics } from '../lib/analytics';
import type { GarminDaily, RollingBandPoint, UserSettings } from '../types/health';

interface BurnoutMonitorTabProps {
  garmin: GarminDaily[];
  settings: UserSettings;
}

function makeAnomalyDotRenderer(normalColor: string) {
  return function AnomalyDot(props: {
    cx?: number;
    cy?: number;
    payload?: RollingBandPoint;
    index?: number;
  }) {
    const { cx, cy, payload, index } = props;
    if (cx === undefined || cy === undefined || payload?.value === null) {
      return <circle key={`empty-${index ?? 0}`} cx={0} cy={0} r={0} fill="none" />;
    }
    if (payload?.isAnomaly) {
      return (
        <circle
          key={`anom-${payload.date}`}
          cx={cx}
          cy={cy}
          r={4.5}
          fill="#F87171"
          stroke="#11151C"
          strokeWidth={1.5}
        />
      );
    }
    return (
      <circle
        key={`norm-${payload?.date ?? index}`}
        cx={cx}
        cy={cy}
        r={2}
        fill={normalColor}
      />
    );
  };
}

export function BurnoutMonitorTab({ garmin, settings }: BurnoutMonitorTabProps) {
  const [windowDays, setWindowDays] = useState<30 | 60 | 90>(30);

  const burnout = useMemo(
    () => computeBurnoutAnalytics(garmin, settings.baseline_days, windowDays),
    [garmin, settings.baseline_days, windowDays]
  );
  const snapshotStats = useMemo(() => computeHealthSnapshotAnalytics(garmin), [garmin]);
  const recentSnapshots = useMemo(
    () => [...snapshotStats.entries].reverse().slice(0, 10),
    [snapshotStats.entries]
  );

  const rhrDot = useMemo(() => makeAnomalyDotRenderer('#FBBF24'), []);
  const hrvDot = useMemo(() => makeAnomalyDotRenderer('#2DD4BF'), []);
  const gap = burnout.weekdayVsWeekend;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + Window Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#EDF2F7] flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-400" />
            高壓過勞監控
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            {settings.baseline_days} 天滾動個人基線 ± 標準差區間帶與平日／週末恢復落差
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-[#161B22] p-1 border border-[#2A3240]">
          {([30, 60, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setWindowDays(days)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium font-mono tabular-nums transition ${
                windowDays === days
                  ? 'bg-teal-400/20 text-teal-200 border border-teal-400/40'
                  : 'text-[#94A3B8] hover:text-[#EDF2F7] border border-transparent'
              }`}
            >
              {days} 天
            </button>
          ))}
        </div>
      </div>

      {/* Streaks + Weekday vs Weekend Gap */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-4">
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <h3 className="text-sm font-semibold text-[#EDF2F7]">連續高壓天數統計</h3>
          <p className="text-xs text-[#94A3B8]">
            定義：每日平均壓力 ≥ 40 或高壓累積時長 ≥ 2 小時
          </p>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="bg-[#1E2530] rounded-xl p-3">
              <p className="text-xs text-[#94A3B8]">目前連續高壓</p>
              <p
                className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                  burnout.currentHighStressStreak >= 3 ? 'text-red-300' : 'text-[#EDF2F7]'
                }`}
              >
                {burnout.currentHighStressStreak}
                <span className="text-xs font-normal text-[#94A3B8] ml-1">天</span>
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl p-3">
              <p className="text-xs text-[#94A3B8]">區間最長連續</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-300 mt-1">
                {burnout.maxHighStressStreak}
                <span className="text-xs font-normal text-[#94A3B8] ml-1">天</span>
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-[#EDF2F7]">工作日（週一～五）vs. 週末恢復落差</h3>
            <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
              平日 {gap.weekdayCount} 天 · 週末 {gap.weekendCount} 天
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="bg-[#1E2530] rounded-xl p-3">
              <p className="text-[#94A3B8]">平均壓力</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7] mt-1">
                {gap.weekdayAvgStress ?? '--'} vs {gap.weekendAvgStress ?? '--'}
              </p>
              <p className="text-[11px] text-amber-300 font-mono tabular-nums mt-0.5">
                落差 {gap.stressDropGap !== null ? `-${gap.stressDropGap}` : '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl p-3">
              <p className="text-[#94A3B8]">夜間 HRV</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7] mt-1">
                {gap.weekdayAvgHrv ?? '--'} vs {gap.weekendAvgHrv ?? '--'}
              </p>
              <p className="text-[11px] text-teal-300 font-mono tabular-nums mt-0.5">
                週末 {gap.hrvRecoveryGap !== null ? `${gap.hrvRecoveryGap >= 0 ? `+${gap.hrvRecoveryGap}` : gap.hrvRecoveryGap} ms` : '--'}
              </p>
            </div>
            <div className="bg-[#1E2530] rounded-xl p-3">
              <p className="text-[#94A3B8]">平均睡眠</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7] mt-1">
                {gap.weekdayAvgSleepHours ?? '--'}h vs {gap.weekendAvgSleepHours ?? '--'}h
              </p>
              <p className="text-[11px] text-sky-300 font-mono tabular-nums mt-0.5">
                充電 {gap.weekdayAvgRecharge ?? '--'} vs {gap.weekendAvgRecharge ?? '--'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* RHR Rolling Baseline ± SD Chart */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-[#EDF2F7] flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-red-400" />
            靜止心率 RHR 與 {settings.baseline_days} 天滾動基線 ± SD（紅點為 ≥ +3 bpm 異常日）
          </h3>
        </div>
        <div className="h-60 sm:h-68 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={burnout.rhrSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#2A3240" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => d.slice(5)}
                stroke="#64748B"
                tick={{ fontSize: 11, fill: '#94A3B8' }}
              />
              <YAxis
                domain={['dataMin - 4', 'dataMax + 4']}
                stroke="#64748B"
                tick={{ fontSize: 11, fill: '#94A3B8' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#11151C',
                  borderColor: '#2A3240',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="bandBase"
                stackId="rhrBand"
                stroke="none"
                fill="transparent"
                legendType="none"
                name="下緣"
              />
              <Area
                type="monotone"
                dataKey="bandSpan"
                stackId="rhrBand"
                stroke="none"
                fill="#FBBF24"
                fillOpacity={0.14}
                name="基線 ±1 SD"
              />
              <Line
                type="monotone"
                dataKey="baselineMean"
                name="滾動基線"
                stroke="#94A3B8"
                strokeDasharray="4 4"
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="value"
                name="RHR (bpm)"
                stroke="#FBBF24"
                strokeWidth={2}
                dot={rhrDot}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Overnight HRV Rolling Baseline ± SD Chart */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <h3 className="text-sm font-semibold text-[#EDF2F7]">
          夜間 HRV 與 {settings.baseline_days} 天滾動基線 ± SD（紅點為明顯偏低警戒日）
        </h3>
        <div className="h-60 sm:h-68 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={burnout.hrvSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#2A3240" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => d.slice(5)}
                stroke="#64748B"
                tick={{ fontSize: 11, fill: '#94A3B8' }}
              />
              <YAxis
                domain={['dataMin - 6', 'dataMax + 6']}
                stroke="#64748B"
                tick={{ fontSize: 11, fill: '#94A3B8' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#11151C',
                  borderColor: '#2A3240',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="bandBase"
                stackId="hrvBand"
                stroke="none"
                fill="transparent"
                legendType="none"
                name="下緣"
              />
              <Area
                type="monotone"
                dataKey="bandSpan"
                stackId="hrvBand"
                stroke="none"
                fill="#2DD4BF"
                fillOpacity={0.14}
                name="基線 ±1 SD"
              />
              <Line
                type="monotone"
                dataKey="baselineMean"
                name="滾動基線"
                stroke="#94A3B8"
                strokeDasharray="4 4"
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="value"
                name="HRV (ms)"
                stroke="#2DD4BF"
                strokeWidth={2}
                dot={hrvDot}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Stress vs Body Battery High/Low */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <h3 className="text-sm font-semibold text-[#EDF2F7]">
          每日平均壓力 vs. Body Battery 高低點對照
        </h3>
        <div className="h-60 sm:h-68 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={burnout.stressVsBbSeries}
              margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
            >
              <CartesianGrid stroke="#2A3240" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => d.slice(5)}
                stroke="#64748B"
                tick={{ fontSize: 11, fill: '#94A3B8' }}
              />
              <YAxis domain={[0, 100]} stroke="#64748B" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#11151C',
                  borderColor: '#2A3240',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="stressAvg" name="平均壓力" radius={[4, 4, 0, 0]}>
                {burnout.stressVsBbSeries.map((entry) => (
                  <Cell
                    key={entry.date}
                    fill={entry.isHighStress ? '#F87171' : '#FBBF24'}
                    fillOpacity={0.45}
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="bbHigh"
                name="電量高點"
                stroke="#34D399"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="bbLow"
                name="電量低點"
                stroke="#94A3B8"
                strokeWidth={1.8}
                dot={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Health Snapshot Section */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-[#EDF2F7] flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-400" />
              健康快報追蹤（Health Snapshot）
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              2 分鐘定點檢測的 RMSSD、SDRR、即時心率與壓力變化（比較早晚疲勞累積）
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
            共 {snapshotStats.entries.length} 筆紀錄
          </span>
        </div>

        {snapshotStats.entries.length === 0 ? (
          <div className="rounded-xl bg-[#1E2530]/60 border border-[#2A3240] p-5 text-center text-xs text-[#94A3B8]">
            尚無健康快報紀錄。在 Garmin 手錶執行「健康快報（Health Snapshot）」2 分鐘檢測並同步後，此處會自動顯示 RMSSD 與早晚對比趨勢。
          </div>
        ) : (
          <div className="space-y-4">
            {/* Morning vs Evening Comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-[#1E2530] border border-[#2A3240] rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-teal-300">上午檢測平均（05:00–11:59）</span>
                  <span className="font-mono tabular-nums text-[#94A3B8]">
                    {snapshotStats.morningVsEvening.morningCount} 次
                  </span>
                </div>
                <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7]">
                  RMSSD {snapshotStats.morningVsEvening.morningAvgRmssd ?? '--'} ms · 心率{' '}
                  {snapshotStats.morningVsEvening.morningAvgHr ?? '--'} bpm · 壓力{' '}
                  {snapshotStats.morningVsEvening.morningAvgStress ?? '--'}
                </p>
              </div>
              <div className="bg-[#1E2530] border border-[#2A3240] rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-amber-300">午後・夜間檢測平均（12:00–04:59）</span>
                  <span className="font-mono tabular-nums text-[#94A3B8]">
                    {snapshotStats.morningVsEvening.eveningCount} 次
                  </span>
                </div>
                <p className="font-mono tabular-nums text-sm font-bold text-[#EDF2F7]">
                  RMSSD {snapshotStats.morningVsEvening.eveningAvgRmssd ?? '--'} ms · 心率{' '}
                  {snapshotStats.morningVsEvening.eveningAvgHr ?? '--'} bpm · 壓力{' '}
                  {snapshotStats.morningVsEvening.eveningAvgStress ?? '--'}
                </p>
              </div>
            </div>

            {snapshotStats.entries.length >= 2 && (
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={snapshotStats.entries.slice(-20)}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#2A3240" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      stroke="#64748B"
                      tick={{ fontSize: 10, fill: '#94A3B8' }}
                    />
                    <YAxis stroke="#64748B" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#11151C',
                        borderColor: '#2A3240',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="rmssd_ms"
                      name="RMSSD (ms)"
                      stroke="#2DD4BF"
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#2DD4BF' }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="sdrr_ms"
                      name="SDRR (ms)"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      dot={{ r: 2.5, fill: '#38BDF8' }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="hr_avg"
                      name="平均心率 (bpm)"
                      stroke="#FBBF24"
                      strokeWidth={1.8}
                      dot={{ r: 2.5, fill: '#FBBF24' }}
                      connectNulls
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Recent Snapshot Entries Table / Cards */}
            <div className="overflow-x-auto rounded-xl border border-[#2A3240]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#1E2530] text-[#94A3B8]">
                  <tr>
                    <th className="py-2 px-3 font-medium">時間</th>
                    <th className="py-2 px-3 font-medium">項目</th>
                    <th className="py-2 px-3 font-medium text-right">RMSSD</th>
                    <th className="py-2 px-3 font-medium text-right">SDRR</th>
                    <th className="py-2 px-3 font-medium text-right">心率</th>
                    <th className="py-2 px-3 font-medium text-right">壓力</th>
                    <th className="py-2 px-3 font-medium text-right">呼吸</th>
                    <th className="py-2 px-3 font-medium text-right">血氧</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A3240] font-mono tabular-nums">
                  {recentSnapshots.map((s) => (
                    <tr key={s.id} className="hover:bg-[#1E2530]/40">
                      <td className="py-2 px-3 text-[#EDF2F7] whitespace-nowrap">{s.shortLabel}</td>
                      <td className="py-2 px-3 font-sans text-[#94A3B8] whitespace-nowrap">{s.name}</td>
                      <td className="py-2 px-3 text-right text-teal-300 font-semibold">
                        {s.rmssd_ms !== undefined ? `${s.rmssd_ms} ms` : '--'}
                      </td>
                      <td className="py-2 px-3 text-right text-sky-300">
                        {s.sdrr_ms !== undefined ? `${s.sdrr_ms} ms` : '--'}
                      </td>
                      <td className="py-2 px-3 text-right text-[#EDF2F7]">
                        {s.hr_avg !== undefined ? `${s.hr_avg} bpm` : '--'}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-300">
                        {s.stress_avg ?? '--'}
                      </td>
                      <td className="py-2 px-3 text-right text-[#94A3B8]">
                        {s.respiration_avg !== undefined ? `${s.respiration_avg}` : '--'}
                      </td>
                      <td className="py-2 px-3 text-right text-[#94A3B8]">
                        {s.spo2_avg !== undefined ? `${s.spo2_avg}%` : '--'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
