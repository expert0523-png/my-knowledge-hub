export type DietStatus = '飲食達標' | '普通' | '外食爆卡';

export const DEFAULT_LIFESTYLE_TAGS: string[] = [
  '下午喝咖啡',
  '飲酒',
  '吃消夜',
  '加班高壓',
  '睡前滑手機',
  '有做伸展/散步',
];

export interface HealthSnapshotEntry {
  id: string;
  name: string;
  start_local: string; // YYYY-MM-DDTHH:MM:SS
  duration_sec?: number;
  hr_avg?: number;
  hr_min?: number;
  hr_max?: number;
  rmssd_ms?: number;
  sdrr_ms?: number;
  stress_avg?: number;
  respiration_avg?: number;
  spo2_avg?: number;
}

export interface GarminDaily {
  date: string; // YYYY-MM-DD
  sleep_total_sec?: number;
  sleep_deep_sec?: number;
  sleep_light_sec?: number;
  sleep_rem_sec?: number;
  sleep_awake_sec?: number;
  sleep_score?: number;
  sleep_start_local?: string; // YYYY-MM-DDTHH:MM:SS
  sleep_end_local?: string;   // YYYY-MM-DDTHH:MM:SS
  hrv_overnight_ms?: number;
  hrv_weekly_avg_ms?: number;
  hrv_status?: string;
  rhr_bpm?: number;
  bb_high?: number;
  bb_low?: number;
  bb_charged?: number;
  bb_drained?: number;
  bb_morning?: number;
  bb_overnight_delta?: number;
  stress_avg?: number;
  stress_max?: number;
  stress_high_sec?: number;
  steps?: number;
  calories_active?: number;
  calories_bmr?: number;
  spo2_avg?: number;
  weight_kg?: number;
  health_snapshots?: HealthSnapshotEntry[];
  synced_at?: string;
}

export interface UserCheckin {
  date: string; // YYYY-MM-DD
  weight_kg?: number;
  waist_cm?: number;
  diet_status?: DietStatus;
  tags: string[];
  notes?: string;
  updated_at?: string;
}

export interface UserSettings {
  target_weight_kg: number;
  daily_step_goal: number;
  lifestyle_tags: string[];
  baseline_days: number;
  last_sync_at?: string;
  last_sync_status?: 'ok' | 'error' | string;
  last_sync_summary?: string;
  updated_at?: string;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  target_weight_kg: 68.0,
  daily_step_goal: 7500,
  lifestyle_tags: DEFAULT_LIFESTYLE_TAGS,
  baseline_days: 30,
};

export type DataMode = 'demo' | 'live';
export type TabId = 'dashboard' | 'sleep' | 'burnout' | 'fatloss' | 'digest';

export interface RollingBandPoint {
  date: string;
  value: number | null;
  baselineMean: number | null;
  baselineSd: number | null;
  upperBand: number | null;
  lowerBand: number | null;
  bandBase: number | null;
  bandSpan: number | null;
  isAnomaly: boolean;
}

export type BurnoutLevel = 'green' | 'yellow' | 'red' | 'unknown';

export interface BurnoutSignalDetail {
  id: 'hrv' | 'rhr' | 'recharge';
  label: string;
  currentText: string;
  baselineText: string;
  status: 'ok' | 'warn' | 'severe' | 'missing';
  message: string;
}

export interface BurnoutStatusResult {
  date: string | null;
  level: BurnoutLevel;
  title: string;
  summary: string;
  signals: BurnoutSignalDetail[];
  actions: string[];
}

export interface SleepDayRow {
  date: string;
  totalHours: number;
  deepHours: number;
  lightHours: number;
  remHours: number;
  awakeHours: number;
  deepPct: number | null;
  sleepScore: number | null;
  recharge: number | null;
  bedtimeOffsetMin: number | null;
  waketimeMin: number | null;
  bedtimeLabel: string | null;
  waketimeLabel: string | null;
}

export interface SleepAnalyticsResult {
  days: SleepDayRow[];
  avgTotalHours: number | null;
  avgDeepPct: number | null;
  avgSleepScore: number | null;
  avgRecharge: number | null;
  avgBedtimeLabel: string | null;
  bedtimeStdMin: number | null;
  avgWaketimeLabel: string | null;
  waketimeStdMin: number | null;
}

export type AttributionPairingMode = 'same_day' | 'next_day';

export interface SleepAttributionItem {
  tag: string;
  nWith: number;
  nWithout: number;
  avgScoreWith: number | null;
  avgScoreWithout: number | null;
  deltaSleepScore: number | null;
  deltaDeepMin: number | null;
  deltaRecharge: number | null;
  hasEnoughSamples: boolean;
}

export interface BurnoutAnalyticsResult {
  rhrSeries: RollingBandPoint[];
  hrvSeries: RollingBandPoint[];
  stressVsBbSeries: {
    date: string;
    stressAvg: number | null;
    stressMax: number | null;
    bbHigh: number | null;
    bbLow: number | null;
    bbMorning: number | null;
    isHighStress: boolean;
  }[];
  currentHighStressStreak: number;
  maxHighStressStreak: number;
  weekdayVsWeekend: {
    weekdayCount: number;
    weekendCount: number;
    weekdayAvgStress: number | null;
    weekendAvgStress: number | null;
    weekdayAvgHrv: number | null;
    weekendAvgHrv: number | null;
    weekdayAvgSleepHours: number | null;
    weekendAvgSleepHours: number | null;
    weekdayAvgRecharge: number | null;
    weekendAvgRecharge: number | null;
    hrvRecoveryGap: number | null;
    stressDropGap: number | null;
  };
}

export type TargetEtaStatus = 'reached' | 'on_track' | 'stalled_or_gaining' | 'insufficient_data';

export interface FatLossAnalyticsResult {
  weightSeries: {
    date: string;
    rawWeight: number | null;
    source: 'checkin' | 'garmin' | null;
    ma7: number | null;
    waistCm: number | null;
  }[];
  latestWeightKg: number | null;
  latestMa7Kg: number | null;
  initialBaselineWeightKg: number | null;
  remainingToTargetKg: number | null;
  progressPct: number | null;
  weeklyRate7dKg: number | null;
  weeklyRate30dKg: number | null;
  etaStatus: TargetEtaStatus;
  estimatedGoalDate: string | null;
  estimatedWeeksRemaining: number | null;
  stepsAndDietSeries: {
    date: string;
    steps: number | null;
    dietStatus: DietStatus | null;
    metStepGoal: boolean;
  }[];
  avgSteps: number | null;
  stepGoalHitRatePct: number | null;
  bingeRiskAfterTrigger: {
    triggerDaysTotal: number;
    triggerNextBingeCount: number;
    triggerNextBingeRatePct: number | null;
    normalDaysTotal: number;
    normalNextBingeCount: number;
    normalNextBingeRatePct: number | null;
  };
}

export interface WeeklyComparisonMetric {
  label: string;
  unit: string;
  thisWeek: number | null;
  prevWeek: number | null;
  delta: number | null;
  higherIsBetter: boolean | null;
}

export interface WeeklyAnomalyDay {
  date: string;
  reasons: string[];
}

export interface WeeklyDailyRow {
  date: string;
  weekdayLabel: string;
  sleepHours: number | null;
  deepPct: number | null;
  sleepScore: number | null;
  bedtime: string | null;
  waketime: string | null;
  hrvMs: number | null;
  rhrBpm: number | null;
  stressAvg: number | null;
  bbMorning: number | null;
  steps: number | null;
  weightKg: number | null;
  dietStatus: DietStatus | null;
  tags: string[];
}

export interface HealthSnapshotPoint extends HealthSnapshotEntry {
  date: string;
  timeLabel: string;
  shortLabel: string;
  bucket: 'morning' | 'afternoon' | 'night';
}

export interface HealthSnapshotAnalyticsResult {
  entries: HealthSnapshotPoint[];
  latest: HealthSnapshotPoint | null;
  avgRmssdMs: number | null;
  avgSdrrMs: number | null;
  avgHrBpm: number | null;
  avgStress: number | null;
  morningVsEvening: {
    morningCount: number;
    eveningCount: number;
    morningAvgRmssd: number | null;
    eveningAvgRmssd: number | null;
    morningAvgHr: number | null;
    eveningAvgHr: number | null;
    morningAvgStress: number | null;
    eveningAvgStress: number | null;
  };
}

export interface WeeklyDigestResult {
  thisWeekStart: string | null;
  thisWeekEnd: string | null;
  prevWeekStart: string | null;
  prevWeekEnd: string | null;
  metrics: WeeklyComparisonMetric[];
  anomalies: WeeklyAnomalyDay[];
  tagCounts: { tag: string; count: number }[];
  dietCounts: Record<DietStatus, number>;
  burnoutStatus: BurnoutStatusResult;
  targetWeightKg: number;
  latestMa7Kg: number | null;
  baselineDays: number;
  dailyStepGoal: number;
  currentHighStressStreak: number;
  weekdayAvgStress: number | null;
  weekendAvgStress: number | null;
  weekdayAvgHrv: number | null;
  weekendAvgHrv: number | null;
  weeklyRate30dKg: number | null;
  estimatedGoalDate: string | null;
  triggerNextBingeRatePct: number | null;
  normalNextBingeRatePct: number | null;
  sleepAttributionTop: {
    tag: string;
    nWith: number;
    deltaSleepScore: number | null;
    deltaDeepMin: number | null;
  }[];
  dailyRows: WeeklyDailyRow[];
  recentSnapshots: {
    date: string;
    time: string;
    name: string;
    rmssdMs: number | null;
    sdrrMs: number | null;
    hrAvg: number | null;
    stressAvg: number | null;
    respirationAvg: number | null;
    spo2Avg: number | null;
  }[];
}
