import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Footprints, Scale, TrendingDown } from 'lucide-react';
import { computeFatLossAnalytics } from '../lib/analytics';
import type { DietStatus, GarminDaily, UserCheckin, UserSettings } from '../types/health';

interface FatLossTabProps {
  garmin: GarminDaily[];
  checkins: UserCheckin[];
  settings: UserSettings;
}

function dietColor(status: DietStatus | null): string {
  if (status === '飲食達標') return '#34D399';
  if (status === '普通') return '#FBBF24';
  if (status === '外食爆卡') return '#F87171';
  return '#475569';
}

function formatRate(rate: number | null): string {
  if (rate === null) return '--';
  return `${rate > 0 ? `+${rate}` : rate} kg/週`;
}

export function FatLossTab({ garmin, checkins, settings }: FatLossTabProps) {
  const fl = useMemo(
    () => computeFatLossAnalytics(garmin, checkins, settings),
    [garmin, checkins, settings]
  );

  const etaHeadline = useMemo(() => {
    if (fl.etaStatus === 'reached') return '已達復跑目標體重';
    if (fl.etaStatus === 'on_track' && fl.estimatedGoalDate) {
      return `${fl.estimatedGoalDate}（約 ${fl.estimatedWeeksRemaining} 週）`;
    }
    if (fl.etaStatus === 'stalled_or_gaining') return '趨勢持平或微升，建議微調熱量赤字';
    return '累積更多體重紀錄後推估';
  }, [fl]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[#EDF2F7] flex items-center gap-2">
          <Scale className="w-5 h-5 text-teal-400" />
          減脂與代謝追蹤
        </h2>
        <p className="text-xs text-[#94A3B8] mt-0.5">
          結合晨起體重（優先採用打卡紀錄）、7 日均線、NEAT 步數與飲食燈號追蹤復跑目標
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">最新 7 日均重</p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#EDF2F7] mt-1">
            {fl.latestMa7Kg !== null ? `${fl.latestMa7Kg} kg` : '--'}
          </p>
          <p className="text-[11px] text-teal-300 font-mono tabular-nums mt-0.5">
            復跑目標 {settings.target_weight_kg} kg
          </p>
        </div>

        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">近 7 天減重速率</p>
          <p
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              (fl.weeklyRate7dKg ?? 0) < 0 ? 'text-emerald-300' : 'text-[#EDF2F7]'
            }`}
          >
            {formatRate(fl.weeklyRate7dKg)}
          </p>
          <p className="text-[11px] text-[#94A3B8] font-mono tabular-nums mt-0.5">
            原始最新 {fl.latestWeightKg !== null ? `${fl.latestWeightKg} kg` : '--'}
          </p>
        </div>

        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">近 30 天回歸速率</p>
          <p
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              (fl.weeklyRate30dKg ?? 0) < 0 ? 'text-emerald-300' : 'text-[#EDF2F7]'
            }`}
          >
            {formatRate(fl.weeklyRate30dKg)}
          </p>
          <p className="text-[11px] text-[#94A3B8] font-mono tabular-nums mt-0.5">
            距離目標 {fl.remainingToTargetKg !== null ? `${fl.remainingToTargetKg} kg` : '--'}
          </p>
        </div>

        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">預估復跑達標日</p>
          <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-teal-300 mt-1 leading-snug">
            {etaHeadline}
          </p>
        </div>
      </div>

      {/* Weight Trend Chart: Raw Scatter + 7d MA + Target */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-[#EDF2F7] flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-teal-400" />
            體重原始散點 vs. 7 日移動平均線（kg）
          </h3>
          <div className="flex items-center gap-3 text-[11px] text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EDF2F7]" /> 打卡體重
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#64748B]" /> Garmin 體重
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-teal-400" /> 7日均線
            </span>
          </div>
        </div>
        <div className="h-64 sm:h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={fl.weightSeries}
              margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
            >
              <CartesianGrid stroke="#2A3240" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => d.slice(5)}
                stroke="#64748B"
                tick={{ fontSize: 11, fill: '#94A3B8' }}
              />
              <YAxis
                domain={[
                  (dataMin: number) => Math.floor(Math.min(dataMin, settings.target_weight_kg) - 1),
                  (dataMax: number) => Math.ceil(dataMax + 1),
                ]}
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
              <ReferenceLine
                y={settings.target_weight_kg}
                stroke="#34D399"
                strokeDasharray="5 5"
                label={{
                  value: `復跑目標 ${settings.target_weight_kg} kg`,
                  fill: '#34D399',
                  fontSize: 11,
                  position: 'insideBottomRight',
                }}
              />
              <Line
                type="monotone"
                dataKey="rawWeight"
                name="原始體重"
                stroke="transparent"
                isAnimationActive={false}
                dot={(props: {
                  cx?: number;
                  cy?: number;
                  payload?: { rawWeight: number | null; source: string | null; date: string };
                  index?: number;
                }) => {
                  const { cx, cy, payload, index } = props;
                  if (cx === undefined || cy === undefined || payload?.rawWeight === null) {
                    return <circle key={`w-empty-${index ?? 0}`} cx={0} cy={0} r={0} fill="none" />;
                  }
                  return (
                    <circle
                      key={`w-${payload?.date ?? index}`}
                      cx={cx}
                      cy={cy}
                      r={3.5}
                      fill={payload?.source === 'checkin' ? '#EDF2F7' : '#64748B'}
                      stroke="#11151C"
                      strokeWidth={1}
                    />
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="ma7"
                name="7日移動平均"
                stroke="#2DD4BF"
                strokeWidth={2.5}
                dot={false}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* NEAT Steps vs Diet Status */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#EDF2F7] flex items-center gap-2">
            <Footprints className="w-4 h-4 text-amber-300" />
            近 30 日步數（NEAT）與飲食燈號對照
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
            <span>平均 {fl.avgSteps?.toLocaleString() ?? '--'} 步 · 達標率 {fl.stepGoalHitRatePct ?? 0}%</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-[11px] text-[#94A3B8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> 飲食達標
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> 普通
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-400" /> 外食爆卡
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-600" /> 尚未打卡
          </span>
        </div>

        <div className="h-60 sm:h-68 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={fl.stepsAndDietSeries}
              margin={{ top: 10, right: 8, left: -10, bottom: 0 }}
            >
              <CartesianGrid stroke="#2A3240" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => d.slice(5)}
                stroke="#64748B"
                tick={{ fontSize: 11, fill: '#94A3B8' }}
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
              <ReferenceLine
                y={settings.daily_step_goal}
                stroke="#2DD4BF"
                strokeDasharray="4 4"
                label={{
                  value: `步數目標 ${settings.daily_step_goal.toLocaleString()}`,
                  fill: '#2DD4BF',
                  fontSize: 11,
                  position: 'insideTopRight',
                }}
              />
              <Bar dataKey="steps" name="當日步數" radius={[4, 4, 0, 0]}>
                {fl.stepsAndDietSeries.map((entry) => (
                  <Cell key={entry.date} fill={dietColor(entry.dietStatus)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Poor Sleep / High Stress -> Next-Day Binge Rate */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-[#EDF2F7]">
              「睡眠不足 (&lt; 6.5h) 或高壓日」隔天出現飲食爆卡比例
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              量化睡眠與工作壓力如何誘發隔日的補償性進食或外食失控
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-[#1E2530] border border-red-400/25 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-red-300 font-medium">睡不好或高壓日 隔天爆卡率</span>
              <span className="font-mono tabular-nums text-[#94A3B8]">
                {fl.bingeRiskAfterTrigger.triggerNextBingeCount} /{' '}
                {fl.bingeRiskAfterTrigger.triggerDaysTotal} 天
              </span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-red-300">
              {fl.bingeRiskAfterTrigger.triggerNextBingeRatePct !== null
                ? `${fl.bingeRiskAfterTrigger.triggerNextBingeRatePct}%`
                : '--'}
            </p>
            <div className="h-2 rounded-full bg-[#11151C] overflow-hidden">
              <div
                className="h-full bg-red-400 rounded-full"
                style={{ width: `${fl.bingeRiskAfterTrigger.triggerNextBingeRatePct ?? 0}%` }}
              />
            </div>
          </div>

          <div className="bg-[#1E2530] border border-emerald-400/25 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-300 font-medium">一般恢復正常日 隔天爆卡率</span>
              <span className="font-mono tabular-nums text-[#94A3B8]">
                {fl.bingeRiskAfterTrigger.normalNextBingeCount} /{' '}
                {fl.bingeRiskAfterTrigger.normalDaysTotal} 天
              </span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-300">
              {fl.bingeRiskAfterTrigger.normalNextBingeRatePct !== null
                ? `${fl.bingeRiskAfterTrigger.normalNextBingeRatePct}%`
                : '--'}
            </p>
            <div className="h-2 rounded-full bg-[#11151C] overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full"
                style={{ width: `${fl.bingeRiskAfterTrigger.normalNextBingeRatePct ?? 0}%` }}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
