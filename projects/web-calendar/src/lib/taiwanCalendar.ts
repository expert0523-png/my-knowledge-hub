const LUNAR_DAY_NAMES = [
  '',
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const SOLAR_TERM_NAMES = [
  '小寒', '大寒', '立春', '雨水', '驚蟄', '春分',
  '清明', '穀雨', '立夏', '小滿', '芒種', '夏至',
  '小暑', '大暑', '立秋', '處暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

// Standard astronomical minute offsets from 1900-01-06 02:05 UTC for the 24 solar terms
const SOLAR_TERM_INFO = [
  0, 21208, 42467, 63836, 85337, 107014,
  128867, 150921, 173149, 195551, 218072, 240693,
  263343, 285989, 308563, 331033, 353350, 375494,
  397447, 419210, 440795, 462224, 483532, 504758,
];

const lunarFmt = new Intl.DateTimeFormat('zh-TW-u-ca-chinese', {
  month: 'short',
  day: 'numeric',
});

// Fallback Taiwan national holidays (used before DGPA JSON is synced or offline)
const TW_FIXED_HOLIDAYS: Record<string, string> = {
  '01-01': '元旦',
  '02-28': '和平紀念日',
  '04-04': '兒童節',
  '05-01': '勞動節',
  '09-28': '教師節',
  '10-10': '國慶日',
  '10-25': '光復節',
  '12-25': '行憲紀念日',
};

const TW_LUNAR_HOLIDAYS: Record<string, string> = {
  '2025-01-28': '除夕',
  '2025-01-29': '春節',
  '2025-01-30': '初二',
  '2025-01-31': '初三',
  '2025-05-31': '端午節',
  '2025-10-06': '中秋節',
  '2026-02-16': '除夕',
  '2026-02-17': '春節',
  '2026-02-18': '初二',
  '2026-02-19': '初三',
  '2026-06-19': '端午節',
  '2026-09-25': '中秋節',
  '2027-02-05': '除夕',
  '2027-02-06': '春節',
  '2027-02-07': '初二',
  '2027-02-08': '初三',
  '2027-06-09': '端午節',
  '2027-09-15': '中秋節',
};

// ============================================================
// DGPA (台灣人事行政總處) Official Calendar Sync & Cache
// Data source: TaiwanCalendar (mirrors DGPA open data via jsDelivr)
// ============================================================

export interface DgpaRawRow {
  date: string;        // 'YYYYMMDD'
  week: string;        // '一'..'日'
  isHoliday: boolean;
  description: string; // e.g. '開國紀念日', '補假', '補行上班', ''
}

export interface DgpaDayEntry {
  isHoliday: boolean;
  description: string;
}

interface DgpaYearCache {
  syncedAt: number;
  days: Record<string, DgpaDayEntry>; // key: 'YYYY-MM-DD'
}

const DGPA_CACHE_KEY = 'treecal_dgpa_cache_v1';
const DGPA_AUTO_SYNC_KEY = 'treecal_dgpa_autosync_v1';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let memoryCache: Record<string, DgpaYearCache> | null = null;

function loadDgpaCache(): Record<string, DgpaYearCache> {
  if (memoryCache) return memoryCache;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DGPA_CACHE_KEY) : null;
    memoryCache = raw ? (JSON.parse(raw) as Record<string, DgpaYearCache>) : {};
  } catch {
    memoryCache = {};
  }
  return memoryCache;
}

function saveDgpaCache(cache: Record<string, DgpaYearCache>) {
  memoryCache = cache;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DGPA_CACHE_KEY, JSON.stringify(cache));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getDgpaAutoSyncEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(DGPA_AUTO_SYNC_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setDgpaAutoSyncEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DGPA_AUTO_SYNC_KEY, String(enabled));
    }
  } catch {
    // ignore
  }
}

export function getDgpaSyncMeta(year: number): { syncedAt: number | null; count: number } {
  const entry = loadDgpaCache()[String(year)];
  if (!entry) return { syncedAt: null, count: 0 };
  return { syncedAt: entry.syncedAt, count: Object.keys(entry.days).length };
}

export function parseDgpaRows(rows: DgpaRawRow[]): Record<string, DgpaDayEntry> {
  const days: Record<string, DgpaDayEntry> = {};
  for (const row of rows) {
    if (!row.date || row.date.length !== 8) continue;
    const ymd = `${row.date.slice(0, 4)}-${row.date.slice(4, 6)}-${row.date.slice(6, 8)}`;
    days[ymd] = {
      isHoliday: Boolean(row.isHoliday),
      description: (row.description || '').trim(),
    };
  }
  return days;
}

/**
 * Injects parsed DGPA data for a given year (useful for tests or manual seeding).
 */
export function setDgpaYearData(year: number, days: Record<string, DgpaDayEntry>): void {
  const cache = loadDgpaCache();
  cache[String(year)] = { syncedAt: Date.now(), days };
  saveDgpaCache(cache);
}

/**
 * Fetches official Taiwan DGPA calendar JSON for the given year.
 * Returns { updated, holidayCount, makeupWorkdayCount }.
 */
export async function syncDgpaYear(
  year: number,
  force = false
): Promise<{ updated: boolean; holidayCount: number; makeupWorkdayCount: number }> {
  const cache = loadDgpaCache();
  const existing = cache[String(year)];

  if (!force && existing && Date.now() - existing.syncedAt < CACHE_TTL_MS) {
    return countDgpaStats(existing.days, false);
  }

  const url = `https://cdn.jsdelivr.net/gh/ruyut/TaiwanCalendar/data/${year}.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`無法取得 ${year} 年人事行政總處行事曆（HTTP ${res.status}）`);
  }
  const rows = (await res.json()) as DgpaRawRow[];
  const days = parseDgpaRows(rows);
  cache[String(year)] = { syncedAt: Date.now(), days };
  saveDgpaCache(cache);
  return countDgpaStats(days, true);
}

function countDgpaStats(
  days: Record<string, DgpaDayEntry>,
  updated: boolean
): { updated: boolean; holidayCount: number; makeupWorkdayCount: number } {
  let holidayCount = 0;
  let makeupWorkdayCount = 0;
  for (const [ymd, info] of Object.entries(days)) {
    const [y, m, d] = ymd.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    const isWeekend = dow === 0 || dow === 6;
    if (info.isHoliday && (!isWeekend || info.description)) {
      holidayCount++;
    } else if (isWeekend && !info.isHoliday) {
      makeupWorkdayCount++;
    }
  }
  return { updated, holidayCount, makeupWorkdayCount };
}

// ============================================================
// Solar Terms + Lunar + Combined DayMeta
// ============================================================

const solarTermCache = new Map<number, Map<string, string>>();

function getSolarTermsForYear(year: number): Map<string, string> {
  const cached = solarTermCache.get(year);
  if (cached) return cached;

  const map = new Map<string, string>();
  const baseUtc = Date.UTC(1900, 0, 6, 2, 5);
  for (let i = 0; i < 24; i++) {
    const ms =
      31556925974.7 * (year - 1900) + SOLAR_TERM_INFO[i] * 60000 + baseUtc;
    const twDate = new Date(ms + 8 * 3600 * 1000);
    const m = String(twDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(twDate.getUTCDate()).padStart(2, '0');
    map.set(`${m}-${d}`, SOLAR_TERM_NAMES[i]);
  }
  solarTermCache.set(year, map);
  return map;
}

export interface DayMeta {
  lunarLabel: string;         // e.g. '廿七', '冬月', '冬至'
  isSolarTerm: boolean;       // highlight solar terms in green
  isLunarMonthFirst: boolean; // highlight lunar 1st in rose/orange
  holidayName: string | null; // e.g. '行憲紀念日', '補假', '補行上班'
  holidayIcon: string | null; // e.g. '🎄', '🧧', '🥮', '💼'
  isHoliday: boolean;         // true for weekends / national holidays / 補假 (false on 補班日!)
  isMakeupWorkday: boolean;   // true for 補班日 (weekend overridden as workday by DGPA)
}

function getHolidayIcon(
  holidayName: string | null,
  solarTerm: string | null,
  isMakeupWorkday: boolean
): string | null {
  if (isMakeupWorkday) return '💼';
  const name = holidayName || '';
  if (name.includes('元旦') || name.includes('開國')) return '🎆';
  if (name.includes('除夕') || name.includes('小年夜')) return '🏮';
  if (name.includes('春節') || name.includes('初二') || name.includes('初三') || name.includes('初四')) return '🧧';
  if (name.includes('和平')) return '🕊️';
  if (name.includes('兒童')) return '🎈';
  if (name.includes('清明')) return '🌿';
  if (name.includes('勞動')) return '🛠️';
  if (name.includes('端午')) return '🐉';
  if (name.includes('教師') || name.includes('孔子')) return '📚';
  if (name.includes('中秋')) return '🥮';
  if (name.includes('國慶')) return '🎉';
  if (name.includes('光復')) return '✨';
  if (name.includes('行憲') || name.includes('聖誕')) return '🎄';
  if (name.includes('補假') || name.includes('調整放假') || name.includes('放假')) return '🏖️';
  if (solarTerm === '冬至') return '🍡';
  if (solarTerm === '清明') return '🌿';
  return null;
}

export function getDayMeta(date: Date): DayMeta {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const md = `${m}-${d}`;
  const ymd = `${y}-${md}`;

  const solarTerm = getSolarTermsForYear(y).get(md) ?? null;

  let lunarMonth = '';
  let baseLunar = '';
  let isLunarMonthFirst = false;
  try {
    const parts = lunarFmt.formatToParts(new Date(y, date.getMonth(), date.getDate(), 12));
    lunarMonth = parts.find((p) => p.type === 'month')?.value ?? '';
    const rawDay = (parts.find((p) => p.type === 'day')?.value ?? '').replace(/日$/, '').trim();
    const numericDay = parseInt(rawDay, 10);

    if (!Number.isNaN(numericDay) && numericDay >= 1 && numericDay <= 30) {
      isLunarMonthFirst = numericDay === 1;
      baseLunar = isLunarMonthFirst
        ? lunarMonth || '初一'
        : LUNAR_DAY_NAMES[numericDay] || rawDay;
    } else if (rawDay) {
      // iOS Safari may already return Chinese numerals like "初一", "三十", "廿七"
      isLunarMonthFirst = rawDay === '初一' || rawDay === '1';
      baseLunar = isLunarMonthFirst ? lunarMonth || '初一' : rawDay;
    }
  } catch {
    // ignore if Intl chinese calendar unavailable
  }

  const lunarLabel = solarTerm ?? baseLunar;

  const dow = date.getDay();
  const isWeekend = dow === 0 || dow === 6;

  // Prefer official DGPA synced data if available for this year
  const dgpaEntry = loadDgpaCache()[String(y)]?.days[ymd];
  if (dgpaEntry) {
    const isMakeupWorkday = isWeekend && !dgpaEntry.isHoliday;
    const holidayName =
      dgpaEntry.description || (isMakeupWorkday ? '補班' : null);
    return {
      lunarLabel,
      isSolarTerm: Boolean(solarTerm),
      isLunarMonthFirst: !solarTerm && isLunarMonthFirst,
      holidayName,
      holidayIcon: getHolidayIcon(holidayName, solarTerm, isMakeupWorkday),
      isHoliday: dgpaEntry.isHoliday,
      isMakeupWorkday,
    };
  }

  // Fallback built-in holidays
  let holidayName: string | null =
    TW_LUNAR_HOLIDAYS[ymd] ?? TW_FIXED_HOLIDAYS[md] ?? null;
  if (!holidayName && solarTerm === '清明') {
    holidayName = '清明節';
  }

  return {
    lunarLabel,
    isSolarTerm: Boolean(solarTerm),
    isLunarMonthFirst: !solarTerm && isLunarMonthFirst,
    holidayName,
    holidayIcon: getHolidayIcon(holidayName, solarTerm, false),
    isHoliday: isWeekend || Boolean(holidayName),
    isMakeupWorkday: false,
  };
}
