import { useMemo, useState } from 'react';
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
import { Clock, Moon, Sparkles } from 'lucide-react';
import { computeSleepAnalytics, computeSleepKillerAttribution } from '../lib/analytics';
import type {
  AttributionPairingMode,
  GarminDaily,
  UserCheckin,
  UserSettings,
} from '../types/health';

interface SleepLabTabProps {
  garmin: GarminDaily[];
  checkins: UserCheckin[];
  settings: UserSettings;
}

type AttributionMetricKey = 'deltaSleepScore' | 'deltaDeepMin' | 'deltaRecharge';

export function SleepLabTab({ garmin, checkins, settings }: SleepLabTabProps) {
  const [windowDays, setWindowDays] = useState<14 | 30 | 90>(30);
  const [pairingMode, setPairingMode] = useState<AttributionPairingMode>('same_day');
  const [metricKey, setMetricKey] = useState<AttributionMetricKey>('deltaSleepScore');

  const sleep = useMemo(() => computeSleepAnalytics(garmin, windowDays), [garmin, windowDays]);

  const attribution = useMemo(
    () =>
      computeSleepKillerAttribution(
        garmin,
        checkins,
        settings.lifestyle_tags,
        pairingMode
      ),
    [garmin, checkins, settings.lifestyle_tags, pairingMode]
  );

  const attributionChartData = useMemo(
    () =>
      attribution
        .filter((item) => item[metricKey] !== null)
        .map((item) => ({
          tag: item.tag,
          delta: item[metricKey] ?? 0,
          nWith: item.nWith,
          nWithout: item.nWithout,
          hasEnoughSamples: item.hasEnoughSamples,
        })),
    [attribution, metricKey]
  );

  const metricMeta = {
    deltaSleepScore: { label: '睡眠分數影響', unit: '分' },
    deltaDeepMin: { label: '深層睡眠影響', unit: '分鐘' },
    deltaRecharge: { label: '夜間充電影響', unit: 'pt' },
  }[metricKey];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + Window Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#EDF2F7] flex items-center gap-2">
            <Moon className="w-5 h-5 text-sky-400" />
            睡眠品質實驗室
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            追蹤深層睡眠結構、作息規律性與生活行為 A/B 歸因影響
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-[#161B22] p-1 border border-[#2A3240]">
          {([14, 30, 90] as const).map((days) => (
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

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">平均總睡眠</p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#EDF2F7] mt-1">
            {sleep.avgTotalHours !== null ? `${sleep.avgTotalHours} hr` : '--'}
          </p>
        </div>
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">平均深層比例</p>
          <p className="text-xl font-bold font-mono tabular-nums text-indigo-300 mt-1">
            {sleep.avgDeepPct !== null ? `${sleep.avgDeepPct}%` : '--'}
          </p>
        </div>
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">平均睡眠分數</p>
          <p className="text-xl font-bold font-mono tabular-nums text-sky-300 mt-1">
            {sleep.avgSleepScore !== null ? sleep.avgSleepScore : '--'}
          </p>
        </div>
        <div className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-3.5 min-w-0">
          <p className="text-xs text-[#94A3B8]">入睡 / 起床規律性</p>
          <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-[#EDF2F7] mt-1">
            {sleep.avgBedtimeLabel ?? '--'} / {sleep.avgWaketimeLabel ?? '--'}
          </p>
          <p className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
            入睡波動 ±{sleep.bedtimeStdMin ?? '--'} 分
          </p>
        </div>
      </div>

      {/* Sleep Stages Stacked Bar Chart */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-[#EDF2F7]">每日睡眠階段結構（小時）</h3>
          <span className="text-xs text-[#94A3B8]">深層 / REM / 淺層 / 清醒</span>
        </div>
        <div className="h-64 sm:h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sleep.days} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
              <Bar dataKey="deepHours" name="深層" stackId="sleep" fill="#6366F1" />
              <Bar dataKey="remHours" name="REM" stackId="sleep" fill="#38BDF8" />
              <Bar dataKey="lightHours" name="淺層" stackId="sleep" fill="#60A5FA" />
              <Bar
                dataKey="awakeHours"
                name="清醒"
                stackId="sleep"
                fill="#F87171"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Overnight Recharge & Sleep Score Trend */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-[#EDF2F7] flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-400" />
            睡眠分數與夜間 Body Battery 充電趨勢
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
            平均夜間充電 +{sleep.avgRecharge ?? '--'}
          </span>
        </div>
        <div className="h-56 sm:h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sleep.days} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
              <Bar dataKey="recharge" name="夜間充電" fill="#2DD4BF" fillOpacity={0.35} radius={[4, 4, 0, 0]} />
              <Line
                type="monotone"
                dataKey="sleepScore"
                name="睡眠分數"
                stroke="#38BDF8"
                strokeWidth={2}
                dot={{ r: 2.5, fill: '#38BDF8' }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Sleep Killer A/B Attribution */}
      <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-[#EDF2F7] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              睡眠殺手歸因分析（A/B 對照排行）
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              比對「有發生 vs. 未發生」各生活標籤對當晚睡眠的實際平均差值
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="選擇歸因對照指標"
              value={metricKey}
              onChange={(e) => setMetricKey(e.target.value as AttributionMetricKey)}
              className="min-h-[38px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] text-xs text-[#EDF2F7] focus:outline-none focus:border-teal-400"
            >
              <option value="deltaSleepScore">睡眠分數差值</option>
              <option value="deltaDeepMin">深層睡眠分鐘差值</option>
              <option value="deltaRecharge">夜間充電差值</option>
            </select>

            <div className="inline-flex rounded-xl bg-[#1E2530] p-1 border border-[#2A3240]">
              <button
                type="button"
                onClick={() => setPairingMode('same_day')}
                className={`px-2.5 py-1 rounded-lg text-xs transition ${
                  pairingMode === 'same_day'
                    ? 'bg-teal-400/20 text-teal-200 border border-teal-400/40'
                    : 'text-[#94A3B8] border border-transparent'
                }`}
              >
                同日配對
              </button>
              <button
                type="button"
                onClick={() => setPairingMode('next_day')}
                className={`px-2.5 py-1 rounded-lg text-xs transition ${
                  pairingMode === 'next_day'
                    ? 'bg-teal-400/20 text-teal-200 border border-teal-400/40'
                    : 'text-[#94A3B8] border border-transparent'
                }`}
              >
                隔晨配對
              </button>
            </div>
          </div>
        </div>

        {attributionChartData.length === 0 ? (
          <div className="rounded-xl bg-[#1E2530]/60 border border-[#2A3240] p-6 text-center text-xs text-[#94A3B8]">
            尚無足夠打卡標籤與睡眠數據配對，完成幾天快速打卡後將自動顯示影響排行。
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 items-start">
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={attributionChartData}
                  margin={{ top: 4, right: 20, left: 24, bottom: 4 }}
                >
                  <CartesianGrid stroke="#2A3240" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="#64748B"
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="tag"
                    width={92}
                    stroke="#64748B"
                    tick={{ fontSize: 11, fill: '#EDF2F7' }}
                  />
                  <ReferenceLine x={0} stroke="#64748B" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#11151C',
                      borderColor: '#2A3240',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [`${val > 0 ? `+${val}` : val} ${metricMeta.unit}`, metricMeta.label]}
                  />
                  <Bar dataKey="delta" radius={[4, 4, 4, 4]}>
                    {attributionChartData.map((entry) => (
                      <Cell
                        key={entry.tag}
                        fill={entry.delta < 0 ? '#F87171' : '#34D399'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {attribution.map((item) => {
                const val = item[metricKey];
                const isNeg = (val ?? 0) < 0;
                return (
                  <div
                    key={item.tag}
                    className="bg-[#1E2530]/75 border border-[#2A3240] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-medium text-[#EDF2F7]">
                          {item.tag}
                        </span>
                        {!item.hasEnoughSamples && (
                          <span className="px-1.5 py-0.5 rounded bg-[#11151C] text-[10px] text-[#94A3B8] border border-[#2A3240]">
                            樣本累積中
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#94A3B8] font-mono tabular-nums mt-0.5">
                        發生 {item.nWith} 天 vs 未發生 {item.nWithout} 天
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <span
                        className={`text-sm font-bold ${
                          val === null
                            ? 'text-[#64748B]'
                            : isNeg
                              ? 'text-red-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {val === null ? '--' : `${val > 0 ? `+${val}` : val} ${metricMeta.unit}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
