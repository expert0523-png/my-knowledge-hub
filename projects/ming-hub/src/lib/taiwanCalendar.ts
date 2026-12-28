import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

export interface TaiwanDayMeta {
  holidayName?: string;
  isHoliday: boolean;
  isMakeupWorkday: boolean;
  lunarLabel: string;
}

// 2026-2027 Taiwan national holidays & makeup workdays (DGPA baseline)
const HOLIDAYS: Record<string, string> = {
  '2026-01-01': '元旦',
  '2026-02-16': '除夕',
  '2026-02-17': '春節',
  '2026-02-18': '初二',
  '2026-02-19': '初三',
  '2026-02-20': '補假',
  '2026-02-28': '和平紀念日',
  '2026-04-04': '兒童節',
  '2026-04-05': '清明節',
  '2026-04-06': '補假',
  '2026-05-01': '勞動節',
  '2026-06-19': '端午節',
  '2026-09-25': '中秋節',
  '2026-10-10': '國慶日',
  '2026-12-25': '行憲紀念日',
  '2027-01-01': '元旦',
  '2027-02-05': '除夕',
  '2027-02-06': '春節',
  '2027-02-07': '初二',
  '2027-02-08': '初三',
};

const MAKEUP_WORKDAYS: Record<string, string> = {
  '2026-02-07': '補班',
  '2026-12-23': '補班',
};

const LUNAR_DAYS = [
  '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const LUNAR_MONTHS = [
  '', '正月', '二月', '三月', '四月', '五月', '六月',
  '七月', '八月', '九月', '十月', '十一月', '臘月',
];

let lunarFormatter: Intl.DateTimeFormat | null = null;
try {
  lunarFormatter = new Intl.DateTimeFormat('zh-TW-u-ca-chinese', {
    month: 'numeric',
    day: 'numeric',
  });
} catch {
  lunarFormatter = null;
}

export function getLunarLabel(date: Date): string {
  if (!lunarFormatter) return '';
  try {
    const parts = lunarFormatter.formatToParts(date);
    const monthPart = parts.find((p) => p.type === 'month')?.value ?? '';
    const dayPart = parts.find((p) => p.type === 'day')?.value ?? '';
    const dayNum = parseInt(dayPart.replace(/[^0-9]/g, ''), 10);
    if (!Number.isNaN(dayNum) && dayNum >= 1 && dayNum <= 30) {
      if (dayNum === 1) {
        const mNum = parseInt(monthPart.replace(/[^0-9]/g, ''), 10);
        if (!Number.isNaN(mNum) && LUNAR_MONTHS[mNum]) return LUNAR_MONTHS[mNum];
        return monthPart || '初一';
      }
      return LUNAR_DAYS[dayNum] || `${dayNum}`;
    }
    // iOS Safari sometimes returns Chinese numerals directly
    if (dayPart) return dayPart;
  } catch {
    return '';
  }
  return '';
}

export function getTaiwanDayMeta(date: Date): TaiwanDayMeta {
  const key = format(date, 'yyyy-MM-dd');
  const dow = date.getDay();
  const isMakeupWorkday = Boolean(MAKEUP_WORKDAYS[key]);
  const holidayName = HOLIDAYS[key];
  const isWeekend = dow === 0 || dow === 6;
  const isHoliday = !isMakeupWorkday && (Boolean(holidayName) || isWeekend);
  return {
    holidayName,
    isHoliday,
    isMakeupWorkday,
    lunarLabel: getLunarLabel(date),
  };
}

/** Monday-first 35/42-day grid for a given month */
export function buildMonthGrid(anchor: Date): Date[] {
  const start = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
  const days: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function buildWeekGrid(anchor: Date): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export const WEEKDAY_LABELS_MON_FIRST = ['一', '二', '三', '四', '五', '六', '日'];
