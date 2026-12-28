import type {
  AttributionPairingMode,
  BurnoutAnalyticsResult,
  BurnoutSignalDetail,
  BurnoutStatusResult,
  DietStatus,
  FatLossAnalyticsResult,
  GarminDaily,
  HealthSnapshotAnalyticsResult,
  HealthSnapshotPoint,
  RollingBandPoint,
  SleepAnalyticsResult,
  SleepAttributionItem,
  SleepDayRow,
  UserCheckin,
  UserSettings,
  WeeklyAnomalyDay,
  WeeklyComparisonMetric,
  WeeklyDailyRow,
  WeeklyDigestResult,
} from '../types/health';

const MS_PER_DAY = 86_400_000;

export function parseIsoDateUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

export function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(dateStr: string, offsetDays: number): string {
  const dt = parseIsoDateUtc(dateStr);
  return formatUtcDate(new Date(dt.getTime() + offsetDays * MS_PER_DAY));
}

export function diffDays(fromDate: string, toDate: string): number {
  return Math.round(
    (parseIsoDateUtc(toDate).getTime() - parseIsoDateUtc(fromDate).getTime()) / MS_PER_DAY
  );
}

/** ISO weekday: 1 = Monday ... 7 = Sunday */
export function getIsoWeekday(dateStr: string): number {
  const day = parseIsoDateUtc(dateStr).getUTCDay();
  return day === 0 ? 7 : day;
}

export function isWeekend(dateStr: string): boolean {
  return getIsoWeekday(dateStr) >= 6;
}

export function roundTo(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export function sampleStdDev(values: number[]): number | null {
  if (values.length === 0) return null;
  if (values.length === 1) return 0;
  const avg = mean(values)!;
  let sq = 0;
  for (const v of values) {
    const d = v - avg;
    sq += d * d;
  }
  return Math.sqrt(sq / (values.length - 1));
}

export function sortGarminAscending(records: GarminDaily[]): GarminDaily[] {
  return [...records].sort((a, b) => a.date.localeCompare(b.date));
}

export function computeRollingBaseline(
  records: GarminDaily[],
  extractor: (record: GarminDaily) => number | null | undefined,
  windowDays = 30,
  anomalyDetector?: (value: number, baselineMean: number, baselineSd: number) => boolean
): RollingBandPoint[] {
  const sorted = sortGarminAscending(records);
  return sorted.map((record, idx) => {
    const val = extractor(record);
    const currentValue = typeof val === 'number' && Number.isFinite(val) ? val : null;

    const minPriorDate = addDays(record.date, -windowDays);
    const priorValues: number[] = [];
    for (let j = idx - 1; j >= 0; j -= 1) {
      const prev = sorted[j];
      if (prev.date < minPriorDate) break;
      const pv = extractor(prev);
      if (typeof pv === 'number' && Number.isFinite(pv)) {
        priorValues.push(pv);
      }
    }

    if (priorValues.length < 3) {
      return {
        date: record.date,
        value: currentValue,
        baselineMean: null,
        baselineSd: null,
        upperBand: null,
        lowerBand: null,
        bandBase: null,
        bandSpan: null,
        isAnomaly: false,
      };
    }

    const baseMean = roundTo(mean(priorValues)!, 2);
    const baseSd = roundTo(sampleStdDev(priorValues)!, 2);
    const upper = roundTo(baseMean + baseSd, 2);
    const lower = roundTo(baseMean - baseSd, 2);
    const isAnomaly =
      currentValue !== null && anomalyDetector
        ? anomalyDetector(currentValue, baseMean, baseSd)
        : false;

    return {
      date: record.date,
      value: currentValue,
      baselineMean: baseMean,
      baselineSd: baseSd,
      upperBand: upper,
      lowerBand: lower,
      bandBase: lower,
      bandSpan: roundTo(Math.max(0, upper - lower), 2),
      isAnomaly,
    };
  });
}

export function getOvernightRecharge(record: GarminDaily): number | null {
  if (typeof record.bb_overnight_delta === 'number' && Number.isFinite(record.bb_overnight_delta)) {
    return record.bb_overnight_delta;
  }
  if (typeof record.bb_charged === 'number' && Number.isFinite(record.bb_charged)) {
    return record.bb_charged;
  }
  return null;
}

export function evaluateBurnoutStatus(
  records: GarminDaily[],
  baselineDays = 30
): BurnoutStatusResult {
  const sorted = sortGarminAscending(records);
  const candidates = sorted.filter(
    (r) =>
      r.hrv_overnight_ms !== undefined ||
      r.rhr_bpm !== undefined ||
      getOvernightRecharge(r) !== null ||
      r.bb_morning !== undefined
  );

  if (candidates.length === 0) {
    return {
      date: null,
      level: 'unknown',
      title: '尚無足夠生理數據',
      summary: '請先同步 Garmin 數據或啟用 Demo 預覽模式，即可計算個人過勞紅綠燈。',
      signals: [],
      actions: ['等待今日 Garmin 手錶同步後查看即時過勞指標。'],
    };
  }

  const target = candidates[candidates.length - 1];
  const hrvSeries = computeRollingBaseline(sorted, (r) => r.hrv_overnight_ms, baselineDays);
  const rhrSeries = computeRollingBaseline(sorted, (r) => r.rhr_bpm, baselineDays);
  const rechargeSeries = computeRollingBaseline(sorted, (r) => getOvernightRecharge(r), baselineDays);

  const hrvPoint = hrvSeries.find((p) => p.date === target.date);
  const rhrPoint = rhrSeries.find((p) => p.date === target.date);
  const rechargePoint = rechargeSeries.find((p) => p.date === target.date);

  const signals: BurnoutSignalDetail[] = [];

  // 1. HRV vs 30-day rolling baseline
  if (target.hrv_overnight_ms !== undefined) {
    const cur = target.hrv_overnight_ms;
    const baseMean = hrvPoint?.baselineMean ?? null;
    const baseSd = hrvPoint?.baselineSd ?? null;
    let status: BurnoutSignalDetail['status'] = 'ok';
    let message = '自律神經恢復落於個人基線範圍內';
    if (baseMean !== null && baseSd !== null) {
      const warnThresh = baseMean - Math.max(baseSd, 3);
      const severeThresh = baseMean - Math.max(1.5 * baseSd, baseMean * 0.12, 6);
      if (cur < severeThresh) {
        status = 'severe';
        message = `明顯低於 ${baselineDays} 日基線（${roundTo(baseMean, 0)} ms），交感神經過度亢奮`;
      } else if (cur < warnThresh) {
        status = 'warn';
        message = `低於 ${baselineDays} 日基線下緣（${roundTo(warnThresh, 0)} ms），恢復力偏弱`;
      }
    }
    signals.push({
      id: 'hrv',
      label: '昨夜 HRV',
      currentText: `${cur} ms`,
      baselineText: baseMean !== null ? `基線 ${roundTo(baseMean, 0)} ± ${roundTo(baseSd ?? 0, 0)} ms` : '累積基線中',
      status,
      message,
    });
  } else {
    signals.push({
      id: 'hrv',
      label: '昨夜 HRV',
      currentText: '--',
      baselineText: '尚未同步',
      status: 'missing',
      message: '昨夜無 HRV 讀數',
    });
  }

  // 2. RHR vs baseline (+3 bpm warning, +5 bpm severe)
  if (target.rhr_bpm !== undefined) {
    const cur = target.rhr_bpm;
    const baseMean = rhrPoint?.baselineMean ?? null;
    let status: BurnoutSignalDetail['status'] = 'ok';
    let message = '靜止心率平穩';
    if (baseMean !== null) {
      const diff = roundTo(cur - baseMean, 1);
      if (diff >= 5) {
        status = 'severe';
        message = `高於基線 +${diff} bpm，顯示身體處於明顯疲勞或潛在壓力負荷`;
      } else if (diff >= 3) {
        status = 'warn';
        message = `高於基線 +${diff} bpm（警戒門檻 ≥ +3 bpm）`;
      } else {
        message = `較基線 ${diff >= 0 ? `+${diff}` : diff} bpm，屬正常波動`;
      }
    }
    signals.push({
      id: 'rhr',
      label: '靜止心率 RHR',
      currentText: `${cur} bpm`,
      baselineText: baseMean !== null ? `基線 ${roundTo(baseMean, 1)} bpm` : '累積基線中',
      status,
      message,
    });
  } else {
    signals.push({
      id: 'rhr',
      label: '靜止心率 RHR',
      currentText: '--',
      baselineText: '尚未同步',
      status: 'missing',
      message: '今日尚無靜止心率數據',
    });
  }

  // 3. Body Battery overnight recharge & morning level
  const overnightRecharge = getOvernightRecharge(target);
  const morningBb = target.bb_morning;
  if (overnightRecharge !== null || morningBb !== undefined) {
    const baseRecharge = rechargePoint?.baselineMean ?? null;
    const lowThresh = Math.max(30, (baseRecharge ?? 45) * 0.75);
    let status: BurnoutSignalDetail['status'] = 'ok';
    let message = '夜間電量回充充足';

    const severeLow =
      (overnightRecharge !== null && overnightRecharge < 25) ||
      (morningBb !== undefined && morningBb < 40);
    const warnLow =
      (overnightRecharge !== null && overnightRecharge < lowThresh) ||
      (morningBb !== undefined && morningBb < 55);

    if (severeLow) {
      status = 'severe';
      message = '夜間充電嚴重不足，早晨儲備電量偏低';
    } else if (warnLow) {
      status = 'warn';
      message = '夜間電量回充偏少，白天續航力有限';
    }

    const curParts: string[] = [];
    if (overnightRecharge !== null) curParts.push(`+${overnightRecharge}`);
    if (morningBb !== undefined) curParts.push(`晨 ${morningBb}`);

    signals.push({
      id: 'recharge',
      label: '夜間充電 / 晨間電量',
      currentText: curParts.join(' · '),
      baselineText:
        baseRecharge !== null ? `平均充電 +${roundTo(baseRecharge, 0)}` : '建議門檻 ≥ +35',
      status,
      message,
    });
  } else {
    signals.push({
      id: 'recharge',
      label: '夜間充電 / 晨間電量',
      currentText: '--',
      baselineText: '尚未同步',
      status: 'missing',
      message: '尚無 Body Battery 數據',
    });
  }

  const activeSignals = signals.filter((s) => s.status !== 'missing');
  const warnOrSevere = activeSignals.filter((s) => s.status === 'warn' || s.status === 'severe');
  const severeOnly = activeSignals.filter((s) => s.status === 'severe');

  let level: BurnoutStatusResult['level'] = 'green';
  let title = '綠燈｜恢復狀態良好';
  let summary = '生理壓力指標均在個人基線內，今天可維持工作節奏與輕中度活動（如午間散步或核心伸展）。';

  if (activeSignals.length === 0) {
    level = 'unknown';
    title = '指標累積中';
    summary = '等待更多生理指標同步後產生過勞評估。';
  } else if (severeOnly.length >= 2 || warnOrSevere.length >= 2) {
    level = 'red';
    title = '紅燈｜高過勞風險警報';
    summary = '多項恢復指標同時亮警訊，身體交感神經負荷偏高，請嚴格執行減壓防護。';
  } else if (warnOrSevere.length === 1) {
    level = 'yellow';
    title = '黃燈｜輕度過勞警訊';
    summary = '單項恢復指標偏離基線，建議今日控制會議與咖啡因攝取，優先守住今晚睡眠。';
  }

  const actions: string[] = [];
  const hrvSig = signals.find((s) => s.id === 'hrv');
  const rhrSig = signals.find((s) => s.id === 'rhr');
  const recSig = signals.find((s) => s.id === 'recharge');

  if (level === 'red') {
    actions.push('今日暫停高強度運動與額外加班，改為 15 分鐘戶外慢走或 10 分鐘腹式呼吸。');
    actions.push('下午 14:00 後完全避免咖啡因，目標比平時提早 45 分鐘上床。');
  } else if (level === 'yellow') {
    actions.push('以輕鬆步數達標（NEAT 散步）取代高強度訓練，避免生理壓力疊加。');
    actions.push('睡前 60 分鐘減少藍光與工作訊息，避免飲酒或消夜干擾深層睡眠。');
  } else if (level === 'green') {
    actions.push('保持穩定的 7,500+ 步日常活動量，穩定製造溫和熱量赤字。');
    actions.push('維持固定上床時段，鞏固目前良好的 HRV 與靜止心率節奏。');
  }

  if (rhrSig?.status === 'warn' || rhrSig?.status === 'severe') {
    actions.push('靜止心率偏高：留意水分補充、昨日是否飲酒／晚吃，並觀察是否有輕微感冒前兆。');
  }
  if (hrvSig?.status === 'warn' || hrvSig?.status === 'severe') {
    actions.push('HRV 下降：午休安排 15–20 分鐘閉目養神或 NSDR 放鬆，降低皮質醇負荷。');
  }
  if (recSig?.status === 'warn' || recSig?.status === 'severe') {
    actions.push('電量偏低：重要決策排在上午精神較佳時段，晚間提早結束螢幕使用。');
  }

  return {
    date: target.date,
    level,
    title,
    summary,
    signals,
    actions: Array.from(new Set(actions)).slice(0, 3),
  };
}

function parseLocalClockMinutes(localIso?: string): { rawMinutes: number; label: string } | null {
  if (!localIso) return null;
  const match = localIso.match(/T(\d{2}):(\d{2})/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return {
    rawMinutes: hh * 60 + mm,
    label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
  };
}

export function formatMinutesOffsetToClock(offsetMin: number): string {
  const normalized = ((Math.round(offsetMin) % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60);
  const mm = normalized % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function computeSleepAnalytics(records: GarminDaily[], windowDays = 30): SleepAnalyticsResult {
  const sorted = sortGarminAscending(records);
  const windowSlice = sorted.slice(-windowDays);

  const days: SleepDayRow[] = [];
  for (const r of windowSlice) {
    const deep = r.sleep_deep_sec ?? 0;
    const light = r.sleep_light_sec ?? 0;
    const rem = r.sleep_rem_sec ?? 0;
    const awake = r.sleep_awake_sec ?? 0;
    const total = r.sleep_total_sec ?? deep + light + rem;
    if (total <= 0 && r.sleep_score === undefined) continue;

    const bedParsed = parseLocalClockMinutes(r.sleep_start_local);
    const wakeParsed = parseLocalClockMinutes(r.sleep_end_local);

    // Midnight-safe signed offset for bedtime: 23:45 -> -15, 00:15 -> +15
    const bedtimeOffsetMin =
      bedParsed !== null
        ? bedParsed.rawMinutes >= 12 * 60
          ? bedParsed.rawMinutes - 24 * 60
          : bedParsed.rawMinutes
        : null;

    days.push({
      date: r.date,
      totalHours: roundTo(total / 3600, 2),
      deepHours: roundTo(deep / 3600, 2),
      lightHours: roundTo(light / 3600, 2),
      remHours: roundTo(rem / 3600, 2),
      awakeHours: roundTo(awake / 3600, 2),
      deepPct: total > 0 ? roundTo((deep / total) * 100, 1) : null,
      sleepScore: r.sleep_score ?? null,
      recharge: getOvernightRecharge(r),
      bedtimeOffsetMin,
      waketimeMin: wakeParsed?.rawMinutes ?? null,
      bedtimeLabel: bedParsed?.label ?? null,
      waketimeLabel: wakeParsed?.label ?? null,
    });
  }

  const totalHoursList = days.map((d) => d.totalHours).filter((v) => v > 0);
  const deepPctList = days.map((d) => d.deepPct).filter((v): v is number => v !== null);
  const scoreList = days.map((d) => d.sleepScore).filter((v): v is number => v !== null);
  const rechargeList = days.map((d) => d.recharge).filter((v): v is number => v !== null);
  const bedtimeOffsets = days.map((d) => d.bedtimeOffsetMin).filter((v): v is number => v !== null);
  const waketimeMins = days.map((d) => d.waketimeMin).filter((v): v is number => v !== null);

  const avgBed = mean(bedtimeOffsets);
  const sdBed = sampleStdDev(bedtimeOffsets);
  const avgWake = mean(waketimeMins);
  const sdWake = sampleStdDev(waketimeMins);

  return {
    days,
    avgTotalHours: totalHoursList.length ? roundTo(mean(totalHoursList)!, 2) : null,
    avgDeepPct: deepPctList.length ? roundTo(mean(deepPctList)!, 1) : null,
    avgSleepScore: scoreList.length ? roundTo(mean(scoreList)!, 1) : null,
    avgRecharge: rechargeList.length ? roundTo(mean(rechargeList)!, 1) : null,
    avgBedtimeLabel: avgBed !== null ? formatMinutesOffsetToClock(avgBed) : null,
    bedtimeStdMin: sdBed !== null ? Math.round(sdBed) : null,
    avgWaketimeLabel: avgWake !== null ? formatMinutesOffsetToClock(avgWake) : null,
    waketimeStdMin: sdWake !== null ? Math.round(sdWake) : null,
  };
}

export function computeSleepKillerAttribution(
  records: GarminDaily[],
  checkins: UserCheckin[],
  tagsPool: string[],
  pairingMode: AttributionPairingMode = 'same_day'
): SleepAttributionItem[] {
  const garminByDate = new Map<string, GarminDaily>(records.map((r) => [r.date, r]));
  const paired: { checkin: UserCheckin; sleep: GarminDaily }[] = [];

  for (const checkin of checkins) {
    const targetDate = pairingMode === 'next_day' ? addDays(checkin.date, 1) : checkin.date;
    const sleep = garminByDate.get(targetDate);
    if (!sleep) continue;
    if (
      sleep.sleep_score === undefined &&
      sleep.sleep_deep_sec === undefined &&
      getOvernightRecharge(sleep) === null
    ) {
      continue;
    }
    paired.push({ checkin, sleep });
  }

  const allTags = Array.from(
    new Set([...tagsPool, ...checkins.flatMap((c) => c.tags ?? [])])
  ).filter(Boolean);

  const items: SleepAttributionItem[] = allTags.map((tag) => {
    const withTag = paired.filter((p) => p.checkin.tags?.includes(tag));
    const withoutTag = paired.filter((p) => !p.checkin.tags?.includes(tag));

    const avgMetric = (
      group: typeof paired,
      getter: (g: GarminDaily) => number | null | undefined
    ): number | null => {
      const vals = group
        .map((item) => getter(item.sleep))
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      return mean(vals);
    };

    const scoreWith = avgMetric(withTag, (s) => s.sleep_score);
    const scoreWithout = avgMetric(withoutTag, (s) => s.sleep_score);
    const deepWith = avgMetric(withTag, (s) =>
      s.sleep_deep_sec !== undefined ? s.sleep_deep_sec / 60 : null
    );
    const deepWithout = avgMetric(withoutTag, (s) =>
      s.sleep_deep_sec !== undefined ? s.sleep_deep_sec / 60 : null
    );
    const recWith = avgMetric(withTag, (s) => getOvernightRecharge(s));
    const recWithout = avgMetric(withoutTag, (s) => getOvernightRecharge(s));

    return {
      tag,
      nWith: withTag.length,
      nWithout: withoutTag.length,
      avgScoreWith: scoreWith !== null ? roundTo(scoreWith, 1) : null,
      avgScoreWithout: scoreWithout !== null ? roundTo(scoreWithout, 1) : null,
      deltaSleepScore:
        scoreWith !== null && scoreWithout !== null ? roundTo(scoreWith - scoreWithout, 1) : null,
      deltaDeepMin:
        deepWith !== null && deepWithout !== null ? roundTo(deepWith - deepWithout, 1) : null,
      deltaRecharge:
        recWith !== null && recWithout !== null ? roundTo(recWith - recWithout, 1) : null,
      hasEnoughSamples: withTag.length >= 3 && withoutTag.length >= 3,
    };
  });

  // Sort most negative impact first, pushing tags without delta to the bottom
  return items.sort((a, b) => {
    if (a.deltaSleepScore === null && b.deltaSleepScore === null) return b.nWith - a.nWith;
    if (a.deltaSleepScore === null) return 1;
    if (b.deltaSleepScore === null) return -1;
    return a.deltaSleepScore - b.deltaSleepScore;
  });
}

export function isHighStressDay(record: GarminDaily): boolean {
  return (record.stress_avg ?? 0) >= 40 || (record.stress_high_sec ?? 0) >= 7200;
}

export function computeBurnoutAnalytics(
  records: GarminDaily[],
  baselineDays = 30,
  windowDays = 30
): BurnoutAnalyticsResult {
  const sorted = sortGarminAscending(records);

  const fullRhr = computeRollingBaseline(
    sorted,
    (r) => r.rhr_bpm,
    baselineDays,
    (val, baseMean) => val >= baseMean + 3
  );
  const fullHrv = computeRollingBaseline(
    sorted,
    (r) => r.hrv_overnight_ms,
    baselineDays,
    (val, baseMean, baseSd) => val < baseMean - Math.max(baseSd, 3)
  );

  const rhrSeries = fullRhr.slice(-windowDays);
  const hrvSeries = fullHrv.slice(-windowDays);
  const windowRecords = sorted.slice(-windowDays);

  const stressVsBbSeries = windowRecords.map((r) => ({
    date: r.date,
    stressAvg: r.stress_avg ?? null,
    stressMax: r.stress_max ?? null,
    bbHigh: r.bb_high ?? null,
    bbLow: r.bb_low ?? null,
    bbMorning: r.bb_morning ?? null,
    isHighStress: isHighStressDay(r),
  }));

  // Streaks across windowRecords (ignoring days missing stress entirely? Treat missing as break for safety)
  let maxStreak = 0;
  let running = 0;
  for (const r of windowRecords) {
    if (isHighStressDay(r)) {
      running += 1;
      if (running > maxStreak) maxStreak = running;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const r = sorted[i];
    if (r.stress_avg === undefined && r.stress_high_sec === undefined) continue;
    if (isHighStressDay(r)) currentStreak += 1;
    else break;
  }

  const weekdays = windowRecords.filter((r) => !isWeekend(r.date));
  const weekends = windowRecords.filter((r) => isWeekend(r.date));

  const avgField = (list: GarminDaily[], fn: (r: GarminDaily) => number | null | undefined, digits = 1) => {
    const vals = list.map(fn).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const m = mean(vals);
    return m !== null ? roundTo(m, digits) : null;
  };

  const weekdayAvgStress = avgField(weekdays, (r) => r.stress_avg, 1);
  const weekendAvgStress = avgField(weekends, (r) => r.stress_avg, 1);
  const weekdayAvgHrv = avgField(weekdays, (r) => r.hrv_overnight_ms, 1);
  const weekendAvgHrv = avgField(weekends, (r) => r.hrv_overnight_ms, 1);
  const weekdayAvgSleepHours = avgField(
    weekdays,
    (r) => (r.sleep_total_sec ? r.sleep_total_sec / 3600 : null),
    2
  );
  const weekendAvgSleepHours = avgField(
    weekends,
    (r) => (r.sleep_total_sec ? r.sleep_total_sec / 3600 : null),
    2
  );
  const weekdayAvgRecharge = avgField(weekdays, (r) => getOvernightRecharge(r), 1);
  const weekendAvgRecharge = avgField(weekends, (r) => getOvernightRecharge(r), 1);

  return {
    rhrSeries,
    hrvSeries,
    stressVsBbSeries,
    currentHighStressStreak: currentStreak,
    maxHighStressStreak: maxStreak,
    weekdayVsWeekend: {
      weekdayCount: weekdays.length,
      weekendCount: weekends.length,
      weekdayAvgStress,
      weekendAvgStress,
      weekdayAvgHrv,
      weekendAvgHrv,
      weekdayAvgSleepHours,
      weekendAvgSleepHours,
      weekdayAvgRecharge,
      weekendAvgRecharge,
      hrvRecoveryGap:
        weekendAvgHrv !== null && weekdayAvgHrv !== null
          ? roundTo(weekendAvgHrv - weekdayAvgHrv, 1)
          : null,
      stressDropGap:
        weekdayAvgStress !== null && weekendAvgStress !== null
          ? roundTo(weekdayAvgStress - weekendAvgStress, 1)
          : null,
    },
  };
}

function olsWeeklySlopeKg(points: { date: string; weight: number }[]): number | null {
  if (points.length < 3) return null;
  const origin = points[0].date;
  const xs = points.map((p) => diffDays(origin, p.date));
  const ys = points.map((p) => p.weight);
  const xBar = mean(xs)!;
  const yBar = mean(ys)!;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const dx = xs[i] - xBar;
    num += dx * (ys[i] - yBar);
    den += dx * dx;
  }
  if (den <= 0) return null;
  const dailySlope = num / den;
  return roundTo(dailySlope * 7, 2);
}

export function computeFatLossAnalytics(
  records: GarminDaily[],
  checkins: UserCheckin[],
  settings: UserSettings
): FatLossAnalyticsResult {
  const garminByDate = new Map<string, GarminDaily>(records.map((r) => [r.date, r]));
  const checkinByDate = new Map<string, UserCheckin>(checkins.map((c) => [c.date, c]));
  const allDates = Array.from(new Set([...garminByDate.keys(), ...checkinByDate.keys()])).sort();

  const rawSeries = allDates.map((d) => {
    const c = checkinByDate.get(d);
    const g = garminByDate.get(d);
    let rawWeight: number | null = null;
    let source: 'checkin' | 'garmin' | null = null;
    if (typeof c?.weight_kg === 'number' && Number.isFinite(c.weight_kg)) {
      rawWeight = roundTo(c.weight_kg, 2);
      source = 'checkin';
    } else if (typeof g?.weight_kg === 'number' && Number.isFinite(g.weight_kg)) {
      rawWeight = roundTo(g.weight_kg, 2);
      source = 'garmin';
    }
    return {
      date: d,
      rawWeight,
      source,
      waistCm: typeof c?.waist_cm === 'number' ? roundTo(c.waist_cm, 1) : null,
    };
  });

  // 7-day rolling calendar-window moving average
  const weightSeries = rawSeries.map((pt, idx) => {
    const minDate = addDays(pt.date, -6);
    const vals: number[] = [];
    for (let j = idx; j >= 0; j -= 1) {
      const prev = rawSeries[j];
      if (prev.date < minDate) break;
      if (prev.rawWeight !== null) vals.push(prev.rawWeight);
    }
    return {
      ...pt,
      ma7: vals.length > 0 ? roundTo(mean(vals)!, 2) : null,
    };
  });

  const validWeights = weightSeries.filter(
    (w): w is typeof w & { rawWeight: number } => w.rawWeight !== null
  );
  const latestPoint = validWeights.length > 0 ? validWeights[validWeights.length - 1] : null;
  const latestWeightKg = latestPoint?.rawWeight ?? null;
  const latestMa7Kg = latestPoint?.ma7 ?? null;

  let initialBaselineWeightKg: number | null = null;
  if (validWeights.length > 0) {
    const firstDate = validWeights[0].date;
    const cutoff = addDays(firstDate, 6);
    const initVals = validWeights.filter((w) => w.date <= cutoff).map((w) => w.rawWeight);
    initialBaselineWeightKg = initVals.length ? roundTo(mean(initVals)!, 2) : validWeights[0].rawWeight;
  }

  const refWeight = latestMa7Kg ?? latestWeightKg;
  const target = settings.target_weight_kg;
  const remainingToTargetKg = refWeight !== null ? roundTo(refWeight - target, 2) : null;

  let progressPct: number | null = null;
  if (initialBaselineWeightKg !== null && refWeight !== null) {
    if (initialBaselineWeightKg <= target) {
      progressPct = refWeight <= target ? 100 : 0;
    } else {
      const pct = ((initialBaselineWeightKg - refWeight) / (initialBaselineWeightKg - target)) * 100;
      progressPct = roundTo(Math.max(0, Math.min(100, pct)), 1);
    }
  }

  // Weekly rate 7d (compare latest ma7 vs ma7 around 7 days earlier)
  let weeklyRate7dKg: number | null = null;
  if (latestPoint && latestPoint.ma7 !== null) {
    const targetPrevDate = addDays(latestPoint.date, -7);
    const candidates = weightSeries.filter(
      (w) => w.ma7 !== null && w.date <= addDays(targetPrevDate, 2) && w.date >= addDays(targetPrevDate, -3)
    );
    if (candidates.length > 0) {
      candidates.sort(
        (a, b) =>
          Math.abs(diffDays(targetPrevDate, a.date)) - Math.abs(diffDays(targetPrevDate, b.date))
      );
      const prev = candidates[0];
      const elapsedDays = diffDays(prev.date, latestPoint.date);
      if (elapsedDays >= 4 && prev.ma7 !== null) {
        weeklyRate7dKg = roundTo(((latestPoint.ma7 - prev.ma7) / elapsedDays) * 7, 2);
      }
    }
  }

  // Weekly rate 30d via OLS regression on raw weights
  let weeklyRate30dKg: number | null = null;
  if (latestPoint) {
    const cutoff30 = addDays(latestPoint.date, -29);
    const pts30 = validWeights
      .filter((w) => w.date >= cutoff30)
      .map((w) => ({ date: w.date, weight: w.rawWeight }));
    weeklyRate30dKg = olsWeeklySlopeKg(pts30);
  }

  let etaStatus: FatLossAnalyticsResult['etaStatus'] = 'insufficient_data';
  let estimatedGoalDate: string | null = null;
  let estimatedWeeksRemaining: number | null = null;

  if (refWeight !== null && latestPoint) {
    if (refWeight <= target) {
      etaStatus = 'reached';
      estimatedGoalDate = latestPoint.date;
      estimatedWeeksRemaining = 0;
    } else if (validWeights.length < 3) {
      etaStatus = 'insufficient_data';
    } else {
      const rate =
        weeklyRate30dKg !== null && weeklyRate30dKg < -0.05
          ? weeklyRate30dKg
          : weeklyRate7dKg !== null && weeklyRate7dKg < -0.05
            ? weeklyRate7dKg
            : null;
      if (rate !== null) {
        const weeks = Math.min(104, (refWeight - target) / Math.abs(rate));
        estimatedWeeksRemaining = roundTo(weeks, 1);
        estimatedGoalDate = addDays(latestPoint.date, Math.round(weeks * 7));
        etaStatus = 'on_track';
      } else {
        etaStatus = 'stalled_or_gaining';
      }
    }
  }

  const recentDates = allDates.slice(-30);
  const stepsAndDietSeries = recentDates.map((d) => {
    const g = garminByDate.get(d);
    const c = checkinByDate.get(d);
    const steps = typeof g?.steps === 'number' ? g.steps : null;
    return {
      date: d,
      steps,
      dietStatus: c?.diet_status ?? null,
      metStepGoal: steps !== null && steps >= settings.daily_step_goal,
    };
  });

  const stepVals = stepsAndDietSeries
    .map((s) => s.steps)
    .filter((v): v is number => v !== null);
  const avgSteps = stepVals.length > 0 ? Math.round(mean(stepVals)!) : null;
  const stepGoalHitRatePct =
    stepVals.length > 0
      ? roundTo(
          (stepsAndDietSeries.filter((s) => s.metStepGoal).length / stepVals.length) * 100,
          1
        )
      : null;

  // Next-day binge rate after poor sleep (< 6.5h) or high stress (avg >= 40)
  let triggerDaysTotal = 0;
  let triggerNextBingeCount = 0;
  let normalDaysTotal = 0;
  let normalNextBingeCount = 0;

  for (const g of records) {
    if (g.sleep_total_sec === undefined && g.stress_avg === undefined) continue;
    const nextCheckin = checkinByDate.get(addDays(g.date, 1));
    if (!nextCheckin?.diet_status) continue;

    const poorSleep = g.sleep_total_sec !== undefined && g.sleep_total_sec < 6.5 * 3600;
    const highStress = g.stress_avg !== undefined && g.stress_avg >= 40;
    const isBingeNext = nextCheckin.diet_status === '外食爆卡';

    if (poorSleep || highStress) {
      triggerDaysTotal += 1;
      if (isBingeNext) triggerNextBingeCount += 1;
    } else {
      normalDaysTotal += 1;
      if (isBingeNext) normalNextBingeCount += 1;
    }
  }

  return {
    weightSeries,
    latestWeightKg,
    latestMa7Kg,
    initialBaselineWeightKg,
    remainingToTargetKg,
    progressPct,
    weeklyRate7dKg,
    weeklyRate30dKg,
    etaStatus,
    estimatedGoalDate,
    estimatedWeeksRemaining,
    stepsAndDietSeries,
    avgSteps,
    stepGoalHitRatePct,
    bingeRiskAfterTrigger: {
      triggerDaysTotal,
      triggerNextBingeCount,
      triggerNextBingeRatePct:
        triggerDaysTotal > 0 ? roundTo((triggerNextBingeCount / triggerDaysTotal) * 100, 1) : null,
      normalDaysTotal,
      normalNextBingeCount,
      normalNextBingeRatePct:
        normalDaysTotal > 0 ? roundTo((normalNextBingeCount / normalDaysTotal) * 100, 1) : null,
    },
  };
}

export function computeHealthSnapshotAnalytics(
  records: GarminDaily[]
): HealthSnapshotAnalyticsResult {
  const sorted = sortGarminAscending(records);
  const entries: HealthSnapshotPoint[] = [];

  for (const r of sorted) {
    const snaps = r.health_snapshots;
    if (!Array.isArray(snaps) || snaps.length === 0) continue;
    for (const s of snaps) {
      if (!s) continue;
      const clock = parseLocalClockMinutes(s.start_local);
      const timeLabel = clock?.label ?? '00:00';
      const hour = clock ? Math.floor(clock.rawMinutes / 60) : 12;
      const bucket: HealthSnapshotPoint['bucket'] =
        hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'night';
      entries.push({
        ...s,
        date: r.date,
        timeLabel,
        shortLabel: `${r.date.slice(5)} ${timeLabel}`,
        bucket,
      });
    }
  }

  entries.sort((a, b) => a.start_local.localeCompare(b.start_local));

  const avgField = (
    list: HealthSnapshotPoint[],
    fn: (p: HealthSnapshotPoint) => number | undefined,
    digits = 1
  ): number | null => {
    const vals = list.map(fn).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const m = mean(vals);
    return m !== null ? roundTo(m, digits) : null;
  };

  const morning = entries.filter((e) => e.bucket === 'morning');
  const evening = entries.filter((e) => e.bucket === 'afternoon' || e.bucket === 'night');

  return {
    entries,
    latest: entries.length > 0 ? entries[entries.length - 1] : null,
    avgRmssdMs: avgField(entries, (e) => e.rmssd_ms),
    avgSdrrMs: avgField(entries, (e) => e.sdrr_ms),
    avgHrBpm: avgField(entries, (e) => e.hr_avg, 0),
    avgStress: avgField(entries, (e) => e.stress_avg, 0),
    morningVsEvening: {
      morningCount: morning.length,
      eveningCount: evening.length,
      morningAvgRmssd: avgField(morning, (e) => e.rmssd_ms),
      eveningAvgRmssd: avgField(evening, (e) => e.rmssd_ms),
      morningAvgHr: avgField(morning, (e) => e.hr_avg, 0),
      eveningAvgHr: avgField(evening, (e) => e.hr_avg, 0),
      morningAvgStress: avgField(morning, (e) => e.stress_avg, 0),
      eveningAvgStress: avgField(evening, (e) => e.stress_avg, 0),
    },
  };
}

export function buildWeeklyDigest(
  records: GarminDaily[],
  checkins: UserCheckin[],
  settings: UserSettings
): WeeklyDigestResult {
  const sorted = sortGarminAscending(records);
  const allDates = Array.from(
    new Set([...sorted.map((r) => r.date), ...checkins.map((c) => c.date)])
  ).sort();

  const burnoutStatus = evaluateBurnoutStatus(sorted, settings.baseline_days);
  const burnoutAnalytics = computeBurnoutAnalytics(sorted, settings.baseline_days, 30);
  const fatLoss = computeFatLossAnalytics(sorted, checkins, settings);
  const snapshotStats = computeHealthSnapshotAnalytics(sorted);
  const attribution = computeSleepKillerAttribution(
    sorted,
    checkins,
    settings.lifestyle_tags,
    'same_day'
  );

  if (allDates.length === 0) {
    return {
      thisWeekStart: null,
      thisWeekEnd: null,
      prevWeekStart: null,
      prevWeekEnd: null,
      metrics: [],
      anomalies: [],
      tagCounts: [],
      dietCounts: { 飲食達標: 0, 普通: 0, 外食爆卡: 0 },
      burnoutStatus,
      targetWeightKg: settings.target_weight_kg,
      latestMa7Kg: fatLoss.latestMa7Kg,
      baselineDays: settings.baseline_days,
      dailyStepGoal: settings.daily_step_goal,
      currentHighStressStreak: burnoutAnalytics.currentHighStressStreak,
      weekdayAvgStress: burnoutAnalytics.weekdayVsWeekend.weekdayAvgStress,
      weekendAvgStress: burnoutAnalytics.weekdayVsWeekend.weekendAvgStress,
      weekdayAvgHrv: burnoutAnalytics.weekdayVsWeekend.weekdayAvgHrv,
      weekendAvgHrv: burnoutAnalytics.weekdayVsWeekend.weekendAvgHrv,
      weeklyRate30dKg: fatLoss.weeklyRate30dKg,
      estimatedGoalDate: fatLoss.estimatedGoalDate,
      triggerNextBingeRatePct: fatLoss.bingeRiskAfterTrigger.triggerNextBingeRatePct,
      normalNextBingeRatePct: fatLoss.bingeRiskAfterTrigger.normalNextBingeRatePct,
      sleepAttributionTop: [],
      dailyRows: [],
      recentSnapshots: [],
    };
  }

  const endDate = allDates[allDates.length - 1];
  const thisStart = addDays(endDate, -6);
  const prevEnd = addDays(thisStart, -1);
  const prevStart = addDays(prevEnd, -6);

  const inRange = (d: string, s: string, e: string) => d >= s && d <= e;
  const thisGarmin = sorted.filter((r) => inRange(r.date, thisStart, endDate));
  const prevGarmin = sorted.filter((r) => inRange(r.date, prevStart, prevEnd));
  const thisCheckins = checkins.filter((c) => inRange(c.date, thisStart, endDate));
  const prevCheckins = checkins.filter((c) => inRange(c.date, prevStart, prevEnd));

  const avgArr = (arr: (number | null | undefined)[], digits = 1): number | null => {
    const nums = arr.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const m = mean(nums);
    return m !== null ? roundTo(m, digits) : null;
  };

  const makeMetric = (
    label: string,
    unit: string,
    thisVal: number | null,
    prevVal: number | null,
    higherIsBetter: boolean | null,
    digits = 1
  ): WeeklyComparisonMetric => ({
    label,
    unit,
    thisWeek: thisVal,
    prevWeek: prevVal,
    delta: thisVal !== null && prevVal !== null ? roundTo(thisVal - prevVal, digits) : null,
    higherIsBetter,
  });

  const weightLookup = (listCheckins: UserCheckin[], listGarmin: GarminDaily[]) => {
    const gMap = new Map(listGarmin.map((g) => [g.date, g]));
    const cMap = new Map(listCheckins.map((c) => [c.date, c]));
    const dates = Array.from(new Set([...gMap.keys(), ...cMap.keys()]));
    return dates.map((d) => cMap.get(d)?.weight_kg ?? gMap.get(d)?.weight_kg ?? null);
  };

  const metrics: WeeklyComparisonMetric[] = [
    makeMetric(
      '平均睡眠時長',
      'hr',
      avgArr(thisGarmin.map((r) => (r.sleep_total_sec ? r.sleep_total_sec / 3600 : null)), 2),
      avgArr(prevGarmin.map((r) => (r.sleep_total_sec ? r.sleep_total_sec / 3600 : null)), 2),
      true,
      2
    ),
    makeMetric(
      '平均睡眠分數',
      '分',
      avgArr(thisGarmin.map((r) => r.sleep_score)),
      avgArr(prevGarmin.map((r) => r.sleep_score)),
      true
    ),
    makeMetric(
      '夜間平均 HRV',
      'ms',
      avgArr(thisGarmin.map((r) => r.hrv_overnight_ms)),
      avgArr(prevGarmin.map((r) => r.hrv_overnight_ms)),
      true
    ),
    makeMetric(
      '平均靜止心率 RHR',
      'bpm',
      avgArr(thisGarmin.map((r) => r.rhr_bpm)),
      avgArr(prevGarmin.map((r) => r.rhr_bpm)),
      false
    ),
    makeMetric(
      '平均壓力指數',
      'pt',
      avgArr(thisGarmin.map((r) => r.stress_avg)),
      avgArr(prevGarmin.map((r) => r.stress_avg)),
      false
    ),
    makeMetric(
      '夜間 Body Battery 充電',
      'pt',
      avgArr(thisGarmin.map((r) => getOvernightRecharge(r))),
      avgArr(prevGarmin.map((r) => getOvernightRecharge(r))),
      true
    ),
    makeMetric(
      '每日平均步數',
      '步',
      avgArr(thisGarmin.map((r) => r.steps), 0),
      avgArr(prevGarmin.map((r) => r.steps), 0),
      true,
      0
    ),
    makeMetric(
      '週平均體重',
      'kg',
      avgArr(weightLookup(thisCheckins, thisGarmin), 2),
      avgArr(weightLookup(prevCheckins, prevGarmin), 2),
      false,
      2
    ),
  ];

  // Anomaly days in current week using rolling baselines
  const rhrMap = new Map(
    computeRollingBaseline(
      sorted,
      (r) => r.rhr_bpm,
      settings.baseline_days,
      (v, m) => v >= m + 3
    ).map((p) => [p.date, p])
  );
  const hrvMap = new Map(
    computeRollingBaseline(
      sorted,
      (r) => r.hrv_overnight_ms,
      settings.baseline_days,
      (v, m, sd) => v < m - Math.max(sd, 3)
    ).map((p) => [p.date, p])
  );

  const anomalies: WeeklyAnomalyDay[] = [];
  for (const r of thisGarmin) {
    const reasons: string[] = [];
    if (rhrMap.get(r.date)?.isAnomaly) {
      reasons.push(`RHR 偏高 (${r.rhr_bpm} bpm)`);
    }
    if (hrvMap.get(r.date)?.isAnomaly) {
      reasons.push(`HRV 偏低 (${r.hrv_overnight_ms} ms)`);
    }
    if (r.sleep_total_sec !== undefined && r.sleep_total_sec < 6 * 3600) {
      reasons.push(`睡眠不足 (${roundTo(r.sleep_total_sec / 3600, 1)}h)`);
    }
    if ((r.stress_avg ?? 0) >= 45) {
      reasons.push(`高壓日 (平均 ${r.stress_avg})`);
    }
    if (reasons.length > 0) {
      anomalies.push({ date: r.date, reasons });
    }
  }

  const tagMap = new Map<string, number>();
  const dietCounts: Record<DietStatus, number> = {
    飲食達標: 0,
    普通: 0,
    外食爆卡: 0,
  };
  for (const c of thisCheckins) {
    if (c.diet_status) {
      dietCounts[c.diet_status] = (dietCounts[c.diet_status] ?? 0) + 1;
    }
    for (const t of c.tags ?? []) {
      tagMap.set(t, (tagMap.get(t) ?? 0) + 1);
    }
  }
  const tagCounts = Array.from(tagMap.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);

  const weekdayChars = ['一', '二', '三', '四', '五', '六', '日'];
  const garminByDate = new Map(sorted.map((r) => [r.date, r]));
  const checkinByDate = new Map(checkins.map((c) => [c.date, c]));
  const dailyRows: WeeklyDailyRow[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const dStr = addDays(thisStart, offset);
    const g = garminByDate.get(dStr);
    const c = checkinByDate.get(dStr);
    if (!g && !c) continue;
    const sleepTotal = g?.sleep_total_sec;
    const deepPct =
      sleepTotal && sleepTotal > 0 && g?.sleep_deep_sec !== undefined
        ? roundTo((g.sleep_deep_sec / sleepTotal) * 100, 1)
        : null;
    const bedParsed = parseLocalClockMinutes(g?.sleep_start_local);
    const wakeParsed = parseLocalClockMinutes(g?.sleep_end_local);
    dailyRows.push({
      date: dStr,
      weekdayLabel: weekdayChars[getIsoWeekday(dStr) - 1] ?? '',
      sleepHours: sleepTotal ? roundTo(sleepTotal / 3600, 2) : null,
      deepPct,
      sleepScore: g?.sleep_score ?? null,
      bedtime: bedParsed?.label ?? null,
      waketime: wakeParsed?.label ?? null,
      hrvMs: g?.hrv_overnight_ms ?? null,
      rhrBpm: g?.rhr_bpm ?? null,
      stressAvg: g?.stress_avg ?? null,
      bbMorning: g?.bb_morning ?? getOvernightRecharge(g ?? ({} as GarminDaily)),
      steps: g?.steps ?? null,
      weightKg: c?.weight_kg ?? g?.weight_kg ?? null,
      dietStatus: c?.diet_status ?? null,
      tags: Array.isArray(c?.tags) ? c.tags : [],
    });
  }

  const sleepAttributionTop = attribution
    .filter((item) => item.nWith >= 2 && item.deltaSleepScore !== null)
    .slice(0, 6)
    .map((item) => ({
      tag: item.tag,
      nWith: item.nWith,
      deltaSleepScore: item.deltaSleepScore,
      deltaDeepMin: item.deltaDeepMin,
    }));

  const recentSnapshots = snapshotStats.entries
    .filter((s) => s.date >= prevStart && s.date <= endDate)
    .slice(-10)
    .map((s) => ({
      date: s.date,
      time: s.timeLabel,
      name: s.name,
      rmssdMs: s.rmssd_ms ?? null,
      sdrrMs: s.sdrr_ms ?? null,
      hrAvg: s.hr_avg ?? null,
      stressAvg: s.stress_avg ?? null,
      respirationAvg: s.respiration_avg ?? null,
      spo2Avg: s.spo2_avg ?? null,
    }));

  return {
    thisWeekStart: thisStart,
    thisWeekEnd: endDate,
    prevWeekStart: prevStart,
    prevWeekEnd: prevEnd,
    metrics,
    anomalies,
    tagCounts,
    dietCounts,
    burnoutStatus,
    targetWeightKg: settings.target_weight_kg,
    latestMa7Kg: fatLoss.latestMa7Kg,
    baselineDays: settings.baseline_days,
    dailyStepGoal: settings.daily_step_goal,
    currentHighStressStreak: burnoutAnalytics.currentHighStressStreak,
    weekdayAvgStress: burnoutAnalytics.weekdayVsWeekend.weekdayAvgStress,
    weekendAvgStress: burnoutAnalytics.weekdayVsWeekend.weekendAvgStress,
    weekdayAvgHrv: burnoutAnalytics.weekdayVsWeekend.weekdayAvgHrv,
    weekendAvgHrv: burnoutAnalytics.weekdayVsWeekend.weekendAvgHrv,
    weeklyRate30dKg: fatLoss.weeklyRate30dKg,
    estimatedGoalDate: fatLoss.estimatedGoalDate,
    triggerNextBingeRatePct: fatLoss.bingeRiskAfterTrigger.triggerNextBingeRatePct,
    normalNextBingeRatePct: fatLoss.bingeRiskAfterTrigger.normalNextBingeRatePct,
    sleepAttributionTop,
    dailyRows,
    recentSnapshots,
  };
}

export function formatDigestMarkdown(digest: WeeklyDigestResult): string {
  const period =
    digest.thisWeekStart && digest.thisWeekEnd
      ? `${digest.thisWeekStart} ~ ${digest.thisWeekEnd}`
      : '尚無區間資料';
  const prevPeriod =
    digest.prevWeekStart && digest.prevWeekEnd
      ? `${digest.prevWeekStart} ~ ${digest.prevWeekEnd}`
      : '無前期資料';

  const lines: string[] = [
    '# 角色設定與分析任務（Google AI Studio 個人健康諮詢 Prompt）',
    '',
    '你現在是結合「**睡眠醫學、職業過勞防護（HRV / RHR / Body Battery）與永續減脂復跑教練**」的跨領域健康顧問。',
    '使用者背景：高壓上班族，目前少跑步，核心目標依序為 **(1) 改善睡眠品質、(2) 監控高壓過勞避免累積性崩潰、(3) 穩定減脂至復跑目標體重後安全恢復慢跑**。',
    '請**嚴格根據下方提供的去識別化真實數據**進行判讀（不要編造任何未出現的數字），用繁體中文（台灣用語）給予具體、可執行的分析與建議。',
    '',
    '---',
    '',
    '## 一、個人目標與最新狀態總覽',
    `- **統計區間（本週）**：${period}`,
    `- **對照區間（上週）**：${prevPeriod}`,
    `- **最新過勞紅綠燈**：${digest.burnoutStatus.title}`,
  ];

  for (const sig of digest.burnoutStatus.signals) {
    lines.push(`  - ${sig.label}：目前 **${sig.currentText}**（${sig.baselineText}）→ ${sig.message}`);
  }

  const rateText =
    digest.weeklyRate30dKg !== null
      ? `${digest.weeklyRate30dKg > 0 ? `+${digest.weeklyRate30dKg}` : digest.weeklyRate30dKg} kg/週`
      : '資料累積中';
  lines.push(
    `- **7 日平均體重 / 復跑目標**：${digest.latestMa7Kg !== null ? `${digest.latestMa7Kg} kg` : '--'} / ${digest.targetWeightKg} kg（近 30 天減重速率：${rateText}${digest.estimatedGoalDate ? `，推估達標日 ${digest.estimatedGoalDate}` : ''}）`,
    `- **每日 NEAT 步數目標**：${digest.dailyStepGoal.toLocaleString()} 步`
  );

  lines.push(
    '',
    '## 二、本週 vs. 上週關鍵指標對照',
    '| 指標 | 本週平均 | 上週平均 | 週變化 |',
    '| :--- | :---: | :---: | :---: |'
  );

  for (const m of digest.metrics) {
    const cur = m.thisWeek !== null ? `${m.thisWeek} ${m.unit}` : '--';
    const prev = m.prevWeek !== null ? `${m.prevWeek} ${m.unit}` : '--';
    const delta =
      m.delta !== null ? `${m.delta > 0 ? `+${m.delta}` : m.delta} ${m.unit}` : '--';
    lines.push(`| ${m.label} | ${cur} | ${prev} | ${delta} |`);
  }

  lines.push('', '## 三、近 7 天逐日生理與打卡明細（去識別化）');
  if (digest.dailyRows.length === 0) {
    lines.push('- 本週尚無逐日資料。');
  } else {
    lines.push(
      '| 日期 (週) | 睡眠(hr/深層%/分數) | 入睡–起床 | HRV | RHR | 壓力 | 晨電量 | 步數 | 體重 | 飲食 | 生活標籤 |',
      '| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |'
    );
    for (const r of digest.dailyRows) {
      const sleepStr = `${r.sleepHours ?? '--'}h / ${r.deepPct ?? '--'}% / ${r.sleepScore ?? '--'}`;
      const clockStr = r.bedtime || r.waketime ? `${r.bedtime ?? '--'}–${r.waketime ?? '--'}` : '--';
      lines.push(
        `| ${r.date} (${r.weekdayLabel}) | ${sleepStr} | ${clockStr} | ${r.hrvMs ?? '--'} | ${r.rhrBpm ?? '--'} | ${r.stressAvg ?? '--'} | ${r.bbMorning ?? '--'} | ${r.steps?.toLocaleString() ?? '--'} | ${r.weightKg ?? '--'} | ${r.dietStatus ?? '--'} | ${r.tags.length > 0 ? r.tags.join('、') : '--'} |`
      );
    }
  }

  lines.push('', `## 四、基線趨勢（近 ${digest.baselineDays} 天）、睡眠歸因與行為風險`);
  lines.push(`- **目前連續高壓天數（平均壓力 ≥ 40 或高壓 ≥ 2h）**：${digest.currentHighStressStreak} 天`);
  lines.push(
    `- **工作日（週一～五）vs. 週末恢復對比**：平均壓力 ${digest.weekdayAvgStress ?? '--'} vs ${digest.weekendAvgStress ?? '--'}；夜間 HRV ${digest.weekdayAvgHrv ?? '--'} vs ${digest.weekendAvgHrv ?? '--'} ms`
  );
  if (digest.triggerNextBingeRatePct !== null || digest.normalNextBingeRatePct !== null) {
    lines.push(
      `- **睡眠不足 (<6.5h) 或高壓日 隔天外食爆卡率**：${digest.triggerNextBingeRatePct ?? '--'}%（對照一般日隔天爆卡率：${digest.normalNextBingeRatePct ?? '--'}%）`
    );
  }
  lines.push(
    `- **本週飲食打卡分布**：飲食達標 ${digest.dietCounts.飲食達標} 天 / 普通 ${digest.dietCounts.普通} 天 / 外食爆卡 ${digest.dietCounts.外食爆卡} 天`
  );
  if (digest.tagCounts.length > 0) {
    lines.push(
      `- **本週高頻生活標籤**：${digest.tagCounts.map((t) => `${t.tag} (${t.count}次)`).join('、')}`
    );
  }
  if (digest.sleepAttributionTop.length > 0) {
    const attrText = digest.sleepAttributionTop
      .map(
        (a) =>
          `${a.tag} (${a.nWith}天: 分數 ${a.deltaSleepScore! > 0 ? `+${a.deltaSleepScore}` : a.deltaSleepScore}分 / 深層 ${a.deltaDeepMin !== null ? `${a.deltaDeepMin > 0 ? `+${a.deltaDeepMin}` : a.deltaDeepMin}分` : '--'})`
      )
      .join('；');
    lines.push(`- **睡眠殺手 A/B 歸因影響**：${attrText}`);
  }
  if (digest.anomalies.length === 0) {
    lines.push('- **本週生理異常警示日**：無顯著異常日');
  } else {
    lines.push('- **本週生理異常警示日**：');
    for (const a of digest.anomalies) {
      lines.push(`  - **${a.date}**：${a.reasons.join('、')}`);
    }
  }

  if (digest.recentSnapshots.length > 0) {
    lines.push(
      '',
      '### 近期健康快報（Health Snapshot）紀錄',
      '| 時間 | 項目 | RMSSD (ms) | SDRR (ms) | 心率 (bpm) | 壓力 | 呼吸 (次/分) | 血氧 (%) |',
      '| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |'
    );
    for (const s of digest.recentSnapshots) {
      lines.push(
        `| ${s.date} ${s.time} | ${s.name} | ${s.rmssdMs ?? '--'} | ${s.sdrrMs ?? '--'} | ${s.hrAvg ?? '--'} | ${s.stressAvg ?? '--'} | ${s.respirationAvg ?? '--'} | ${s.spo2Avg ?? '--'} |`
      );
    }
  }

  lines.push(
    '',
    '---',
    '',
    '## 五、請協助我進行以下 5 項深度分析',
    '1. **過勞與恢復診斷**：綜合本週 HRV、RHR 與夜間充電趨勢，判斷我目前處於「可維持輸出」、「需要減量緩衝」還是「高過勞風險」，並指出風險最高的工作日模式。',
    '2. **睡眠品質瓶頸拆解**：從逐日入睡時段、深層睡眠比例與生活標籤歸因，找出最值得優先戒除或調整的前 2 個睡眠干擾因子。',
    '3. **減脂與抗過勞平衡評估**：評估目前步數（NEAT）與飲食節奏是否引發壓力型補償進食；在目前身體恢復狀態下，建議先守住睡眠還是微調熱量？何時適合開始試跑（例如低心率 Zone 2 15–20 分鐘）？',
    '4. **下週 3 項具體可執行微調**：給我剛好 3 條「上班族做得到、有明確時間點或量化門檻」的下週實驗計畫。',
    '5. **精準追問（最多 3 題）**：若需要更精確的作息或訓練處方，請最後反問我最多 3 個關鍵問題（例如工作型態、咖啡時間或近期肌肉痠痛感）讓我補充。'
  );

  return lines.join('\n');
}
