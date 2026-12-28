import type { DietStatus, GarminDaily, UserCheckin, UserSettings } from '../types/health';
import { DEFAULT_LIFESTYLE_TAGS } from '../types/health';
import { addDays, isWeekend } from './analytics';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTaipeiTodayDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export interface DemoDataset {
  garmin: GarminDaily[];
  checkins: UserCheckin[];
  settings: UserSettings;
}

export function generateDemoDataset(endDateStr = getTaipeiTodayDate(), totalDays = 60): DemoDataset {
  const rand = mulberry32(20261214);
  const startDate = addDays(endDateStr, -(totalDays - 1));

  const garmin: GarminDaily[] = [];
  const checkins: UserCheckin[] = [];

  for (let i = 0; i < totalDays; i += 1) {
    const date = addDays(startDate, i);
    const weekend = isWeekend(date);
    const isLatest = i === totalDays - 1;
    const isPrevDay = i === totalDays - 2;

    // Lifestyle tags for day i (correlated with sleep of day i)
    const tags: string[] = [];
    if (!weekend && rand() < 0.42) tags.push('加班高壓');
    if (!weekend && rand() < 0.36) tags.push('下午喝咖啡');
    if (rand() < (weekend ? 0.25 : 0.16)) tags.push('飲酒');
    if (rand() < 0.22) tags.push('吃消夜');
    if (rand() < 0.44) tags.push('睡前滑手機');
    if (rand() < (weekend ? 0.62 : 0.26)) tags.push('有做伸展/散步');

    // Craft realistic high-stress recent buildup on last 2 days so burnout indicator demonstrates alert
    if (isPrevDay) {
      if (!tags.includes('加班高壓')) tags.push('加班高壓');
      if (!tags.includes('睡前滑手機')) tags.push('睡前滑手機');
    }

    const hasAlcohol = tags.includes('飲酒');
    const hasOvertime = tags.includes('加班高壓');
    const hasLateSnack = tags.includes('吃消夜');
    const hasCoffee = tags.includes('下午喝咖啡');
    const hasPhone = tags.includes('睡前滑手機');
    const hasStretch = tags.includes('有做伸展/散步');

    // Stress & NEAT steps
    let stressAvg = Math.round(
      (weekend ? 24 : 43) +
        (hasOvertime ? 11 : 0) +
        (hasAlcohol ? 5 : 0) -
        (hasStretch ? 4 : 0) +
        (rand() - 0.5) * 10
    );
    if (isPrevDay) stressAvg = 54;
    if (isLatest) stressAvg = 48;
    stressAvg = Math.max(15, Math.min(78, stressAvg));

    const stressMax = Math.min(98, stressAvg + Math.round(28 + rand() * 18));
    const stressHighSec = Math.round(
      Math.max(900, (stressAvg - 18) * 260 + (hasOvertime ? 3600 : 0) + rand() * 1800)
    );

    const steps = Math.round(
      (weekend ? 9800 : 6850) +
        (hasStretch ? 1600 : 0) -
        (hasOvertime ? 1200 : 0) +
        (rand() - 0.5) * 2400
    );

    // Sleep stages & timings
    let totalSleepMin =
      (weekend ? 465 : 395) -
      (hasOvertime ? 28 : 0) -
      (hasLateSnack ? 14 : 0) -
      (hasPhone ? 18 : 0) +
      (hasStretch ? 16 : 0) +
      (rand() - 0.5) * 38;
    if (isPrevDay) totalSleepMin = 352; // 5h52m
    if (isLatest) totalSleepMin = 368; // 6h08m
    totalSleepMin = Math.max(300, Math.min(540, Math.round(totalSleepMin)));

    let deepPct =
      0.19 -
      (hasAlcohol ? 0.055 : 0) -
      (hasLateSnack ? 0.025 : 0) -
      (hasCoffee ? 0.015 : 0) +
      (hasStretch ? 0.025 : 0) +
      (rand() - 0.5) * 0.03;
    deepPct = Math.max(0.08, Math.min(0.28, deepPct));

    const remPct = Math.max(0.14, Math.min(0.27, 0.21 - (hasAlcohol ? 0.03 : 0) + (rand() - 0.5) * 0.04));
    const deepSec = Math.round(totalSleepMin * 60 * deepPct);
    const remSec = Math.round(totalSleepMin * 60 * remPct);
    const totalSec = totalSleepMin * 60;
    const lightSec = Math.max(3600, totalSec - deepSec - remSec);
    const awakeSec = Math.round((12 + (hasAlcohol ? 14 : 0) + rand() * 14) * 60);

    let sleepScore =
      (weekend ? 82 : 74) -
      (hasAlcohol ? 12 : 0) -
      (hasLateSnack ? 7 : 0) -
      (hasOvertime ? 6 : 0) -
      (hasCoffee ? 4 : 0) -
      (hasPhone ? 4 : 0) +
      (hasStretch ? 6 : 0) +
      (rand() - 0.5) * 6;
    if (isLatest) sleepScore = 62;
    sleepScore = Math.max(42, Math.min(96, Math.round(sleepScore)));

    // Bedtime clock (cross-midnight between 23:10 and 01:05)
    const bedOffsetMin = Math.round(
      (weekend ? -10 : 5) + (hasOvertime ? 28 : 0) + (hasPhone ? 18 : 0) + (rand() - 0.5) * 26
    );
    const bedNorm = ((bedOffsetMin % 1440) + 1440) % 1440;
    const bedDate = bedOffsetMin < 0 ? addDays(date, -1) : date;
    const bedHh = String(Math.floor(bedNorm / 60)).padStart(2, '0');
    const bedMm = String(bedNorm % 60).padStart(2, '0');

    const wakeTotalMin = bedOffsetMin + totalSleepMin + Math.round(awakeSec / 60);
    const wakeNorm = ((wakeTotalMin % 1440) + 1440) % 1440;
    const wakeHh = String(Math.floor(wakeNorm / 60)).padStart(2, '0');
    const wakeMm = String(wakeNorm % 60).padStart(2, '0');

    // RHR & HRV (gradually improving slightly as weight drops, disrupted by alcohol/overtime)
    let rhr =
      54.5 -
      i * 0.02 +
      (hasAlcohol ? 4.2 : 0) +
      (hasOvertime ? 1.8 : 0) +
      (hasLateSnack ? 1.3 : 0) -
      (hasStretch ? 0.8 : 0) +
      (rand() - 0.5) * 2.2;
    if (isLatest) rhr = 58.2; // >= +3.5 bpm above ~54.5 baseline
    const rhrBpm = Math.round(rhr);

    let hrv =
      56 +
      i * 0.05 -
      (hasAlcohol ? 11 : 0) -
      (hasOvertime ? 5.5 : 0) -
      (hasLateSnack ? 4 : 0) +
      (weekend ? 4 : 0) +
      (hasStretch ? 3.5 : 0) +
      (rand() - 0.5) * 6;
    if (isLatest) hrv = 44; // noticeably below baseline
    const hrvMs = Math.max(26, Math.round(hrv));

    // Body Battery
    let bbDelta =
      54 -
      (hasAlcohol ? 15 : 0) -
      (hasOvertime ? 8 : 0) -
      (hasLateSnack ? 6 : 0) +
      (weekend ? 8 : 0) +
      (hasStretch ? 5 : 0) +
      (rand() - 0.5) * 8;
    if (isLatest) bbDelta = 31;
    const bbOvernightDelta = Math.max(18, Math.min(78, Math.round(bbDelta)));
    const bbLow = Math.max(10, Math.min(34, Math.round(24 - (stressAvg - 35) * 0.25 + rand() * 8)));
    const bbMorning = Math.max(32, Math.min(98, bbLow + bbOvernightDelta));
    const bbHigh = Math.min(100, Math.max(bbMorning, bbMorning + Math.round(rand() * 4)));
    const bbCharged = bbOvernightDelta + Math.round(rand() * 5);
    const bbDrained = Math.max(35, Math.round(bbCharged + (stressAvg - 32) * 0.4 + rand() * 8));

    // Weight trajectory: 76.4 kg -> 73.1 kg over 60 days (~ -0.38 kg/week)
    const baseWeight = 76.4 - i * 0.056;
    const waterRetention = (hasAlcohol ? 0.35 : 0) + (hasLateSnack ? 0.3 : 0) + (rand() - 0.5) * 0.45;
    const weightKg = Math.round((baseWeight + waterRetention) * 10) / 10;

    const garminDoc: GarminDaily = {
      date,
      sleep_total_sec: totalSec,
      sleep_deep_sec: deepSec,
      sleep_light_sec: lightSec,
      sleep_rem_sec: remSec,
      sleep_awake_sec: awakeSec,
      sleep_score: sleepScore,
      sleep_start_local: `${bedDate}T${bedHh}:${bedMm}:00`,
      sleep_end_local: `${date}T${wakeHh}:${wakeMm}:00`,
      hrv_overnight_ms: hrvMs,
      hrv_weekly_avg_ms: Math.round(55 + i * 0.04),
      hrv_status: isLatest ? 'LOW' : 'BALANCED',
      rhr_bpm: rhrBpm,
      bb_high: bbHigh,
      bb_low: bbLow,
      bb_charged: bbCharged,
      bb_drained: bbDrained,
      bb_morning: bbMorning,
      bb_overnight_delta: bbOvernightDelta,
      stress_avg: stressAvg,
      stress_max: stressMax,
      stress_high_sec: stressHighSec,
      steps: Math.max(2500, steps),
      calories_active: Math.round(220 + steps * 0.035),
      calories_bmr: 1640,
      spo2_avg: Math.round((96.6 + rand() * 1.6) * 10) / 10,
      weight_kg: i % 3 === 0 ? weightKg : undefined,
      health_snapshots:
        i >= totalDays - 5
          ? [
              {
                id: `demo-am-${date}`,
                name: 'Health Snapshot – 上午',
                start_local: `${date}T07:12:00`,
                duration_sec: 120,
                hr_avg: Math.round(rhrBpm + 7 + rand() * 4),
                hr_min: Math.round(rhrBpm + 2),
                hr_max: Math.round(rhrBpm + 14),
                rmssd_ms: Math.round((hrvMs + 3 + (rand() - 0.5) * 4) * 10) / 10,
                sdrr_ms: Math.round((hrvMs + 22 + (rand() - 0.5) * 6) * 10) / 10,
                stress_avg: Math.round(20 + rand() * 12),
                respiration_avg: Math.round((15.2 + rand() * 2.2) * 10) / 10,
                spo2_avg: Math.round((95.5 + rand() * 2.5) * 10) / 10,
              },
              ...(i < totalDays - 1
                ? [
                    {
                      id: `demo-pm-${date}`,
                      name: 'Health Snapshot – 傍晚',
                      start_local: `${date}T18:35:00`,
                      duration_sec: 120,
                      hr_avg: Math.round(rhrBpm + 15 + rand() * 6),
                      hr_min: Math.round(rhrBpm + 8),
                      hr_max: Math.round(rhrBpm + 24),
                      rmssd_ms: Math.round(Math.max(22, hrvMs - 8 + (rand() - 0.5) * 4) * 10) / 10,
                      sdrr_ms: Math.round(Math.max(38, hrvMs + 14 + (rand() - 0.5) * 6) * 10) / 10,
                      stress_avg: Math.round(Math.min(72, stressAvg * 0.85 + rand() * 10)),
                      respiration_avg: Math.round((17.5 + rand() * 2.8) * 10) / 10,
                      spo2_avg: Math.round((93.0 + rand() * 3.0) * 10) / 10,
                    },
                  ]
                : []),
            ]
          : undefined,
      synced_at: `${endDateStr}T06:05:00Z`,
    };
    garmin.push(garminDoc);

    // Leave today (isLatest) un-checked-in initially so user can experience the 5-second quick check-in card
    if (!isLatest) {
      const prevGarmin = i > 0 ? garmin[i - 1] : null;
      const prevTriggered =
        prevGarmin !== null &&
        ((prevGarmin.sleep_total_sec !== undefined && prevGarmin.sleep_total_sec < 6.5 * 3600) ||
          (prevGarmin.stress_avg !== undefined && prevGarmin.stress_avg >= 40));

      const rDiet = rand();
      let dietStatus: DietStatus = '飲食達標';
      if (prevTriggered) {
        if (rDiet < 0.44) dietStatus = '外食爆卡';
        else if (rDiet < 0.78) dietStatus = '普通';
        else dietStatus = '飲食達標';
      } else {
        if (rDiet < 0.11) dietStatus = '外食爆卡';
        else if (rDiet < 0.42) dietStatus = '普通';
        else dietStatus = '飲食達標';
      }

      checkins.push({
        date,
        weight_kg: weightKg,
        waist_cm: i % 7 === 0 ? Math.round((86.5 - i * 0.04) * 10) / 10 : undefined,
        diet_status: dietStatus,
        tags,
        updated_at: `${date}T08:15:00Z`,
      });
    }
  }

  const settings: UserSettings = {
    target_weight_kg: 68.0,
    daily_step_goal: 7500,
    lifestyle_tags: [...DEFAULT_LIFESTYLE_TAGS],
    baseline_days: 30,
    last_sync_at: `${endDateStr}T06:05:00Z`,
    last_sync_status: 'ok',
    last_sync_summary: `Demo 模擬同步完成（${totalDays} 天高壓上班族資料）`,
  };

  return { garmin, checkins, settings };
}
