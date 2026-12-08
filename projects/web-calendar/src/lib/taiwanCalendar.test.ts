import { describe, expect, it } from 'vitest';
import { getDayMeta, parseDgpaRows, setDgpaYearData } from './taiwanCalendar';
import { exportEventsToIcs, parseIcsEvents } from './ics';
import type { CalendarEvent } from '../types/calendar';

describe('taiwanCalendar & ICS helpers', () => {
  it('computes lunar dates, solar terms, and Taiwan national holidays accurately', () => {
    const dec7 = getDayMeta(new Date(2026, 11, 7));
    expect(dec7.lunarLabel).toBe('大雪');
    expect(dec7.isSolarTerm).toBe(true);

    const dec22 = getDayMeta(new Date(2026, 11, 22));
    expect(dec22.lunarLabel).toBe('冬至');
    expect(dec22.isSolarTerm).toBe(true);

    const dec25 = getDayMeta(new Date(2026, 11, 25));
    expect(dec25.holidayName).toBe('行憲紀念日');
    expect(dec25.isHoliday).toBe(true);
  });

  it('applies DGPA makeup workdays and compensatory holidays when synced', () => {
    const parsed = parseDgpaRows([
      { date: '20250208', week: '六', isHoliday: false, description: '補行上班' },
      { date: '20250403', week: '四', isHoliday: true, description: '兒童節補假' },
    ]);
    setDgpaYearData(2025, parsed);

    const makeup = getDayMeta(new Date(2025, 1, 8)); // Saturday 2025-02-08
    expect(makeup.isHoliday).toBe(false);
    expect(makeup.isMakeupWorkday).toBe(true);
    expect(makeup.holidayName).toBe('補行上班');

    const comp = getDayMeta(new Date(2025, 3, 3)); // Thursday 2025-04-03
    expect(comp.isHoliday).toBe(true);
    expect(comp.isMakeupWorkday).toBe(false);
    expect(comp.holidayName).toBe('兒童節補假');
  });

  it('round-trips events through ICS export and import', () => {
    const sample: CalendarEvent[] = [
      {
        id: 'ev_ics_1',
        calendarId: 'cal_1',
        labelId: 'lbl_1',
        title: '台東三天兩夜旅遊',
        description: '記得帶防曬\n確認民宿地址',
        location: '台東市',
        startAt: new Date(2026, 11, 25, 0, 0, 0).toISOString(),
        endAt: new Date(2026, 11, 27, 23, 59, 59).toISOString(),
        allDay: true,
        rrule: null,
        createdBy: 'u1',
        createdByName: 'Ming',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'ev_ics_2',
        calendarId: 'cal_1',
        labelId: 'lbl_1',
        title: '家人聚餐',
        description: '信義區燒肉',
        location: '松壽路',
        startAt: '2026-12-08T11:00:00.000Z',
        endAt: '2026-12-08T13:00:00.000Z',
        allDay: false,
        rrule: null,
        createdBy: 'u1',
        createdByName: 'Ming',
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const ics = exportEventsToIcs('家庭日曆', sample);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:台東三天兩夜旅遊');

    const imported = parseIcsEvents(ics);
    expect(imported).toHaveLength(2);
    expect(imported[0].title).toBe('台東三天兩夜旅遊');
    expect(imported[0].allDay).toBe(true);
    expect(new Date(imported[0].startAt).getDate()).toBe(25);
    expect(new Date(imported[0].endAt).getDate()).toBe(27);
    expect(imported[1].location).toBe('松壽路');
  });
});
