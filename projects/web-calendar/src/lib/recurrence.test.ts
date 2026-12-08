import { describe, expect, it } from 'vitest';
import {
  buildRRuleString,
  computeRescheduledEvent,
  describeRRule,
  expandEventsInRange,
  filterEventsByQuery,
} from './recurrence';
import type { CalendarEvent, CalendarLabel } from '../types/calendar';

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'ev_1',
    calendarId: 'cal_1',
    labelId: 'lbl_1',
    title: '每週超市採買',
    description: '買牛奶與水果',
    location: 'Costco',
    startAt: '2026-12-01T10:00:00.000Z',
    endAt: '2026-12-01T11:00:00.000Z',
    allDay: false,
    rrule: null,
    createdBy: 'u1',
    createdByName: 'Ming',
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe('recurrence & search helpers', () => {
  it('expands a weekly recurring event across a month range', () => {
    const start = new Date('2026-12-01T10:00:00.000Z');
    const rrule = buildRRuleString('weekly', start);
    const ev = makeEvent({ rrule });

    const instances = expandEventsInRange(
      [ev],
      new Date('2026-12-01T00:00:00.000Z'),
      new Date('2026-12-31T23:59:59.000Z')
    );

    expect(instances).toHaveLength(5); // Dec 1, 8, 15, 22, 29
    expect(instances.every((i) => i.isRecurring)).toBe(true);
    expect(describeRRule(rrule)).toBe('每週重複');
  });

  it('respects until date for daily recurring events', () => {
    const start = new Date('2026-12-01T09:00:00.000Z');
    const until = new Date('2026-12-03T00:00:00.000Z');
    const rrule = buildRRuleString('daily', start, until);
    const ev = makeEvent({
      startAt: start.toISOString(),
      endAt: '2026-12-01T10:00:00.000Z',
      rrule,
    });

    const instances = expandEventsInRange(
      [ev],
      new Date('2026-12-01T00:00:00.000Z'),
      new Date('2026-12-10T23:59:59.000Z')
    );

    expect(instances).toHaveLength(3);
  });

  it('filters events by title, location, description, and label name', () => {
    const labels: CalendarLabel[] = [
      { id: 'lbl_1', calendarId: 'cal_1', name: '家庭日常', color: '#10b981' },
      { id: 'lbl_2', calendarId: 'cal_1', name: '出遊聚餐', color: '#f59e0b' },
    ];
    const events: CalendarEvent[] = [
      makeEvent({ id: '1', title: '家人聚餐', labelId: 'lbl_2', location: '信義區' }),
      makeEvent({ id: '2', title: '繳水電費', labelId: 'lbl_1', location: '', description: '銀行自動扣款' }),
    ];

    expect(filterEventsByQuery(events, '信義', labels).map((e) => e.id)).toEqual(['1']);
    expect(filterEventsByQuery(events, '扣款', labels).map((e) => e.id)).toEqual(['2']);
    expect(filterEventsByQuery(events, '出遊', labels).map((e) => e.id)).toEqual(['1']);
    expect(filterEventsByQuery(events, '   ', labels)).toEqual([]);
  });

  it('reschedules an event via drag-and-drop while preserving duration and updating rrule', () => {
    const start = new Date(2026, 11, 8, 10, 0); // Dec 8, 10:00 local
    const end = new Date(2026, 11, 8, 11, 30);
    const ev = makeEvent({
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      rrule: buildRRuleString('weekly', start),
    });

    const moved = computeRescheduledEvent(ev, start, new Date(2026, 11, 11), 14);
    const movedStart = new Date(moved.startAt);
    const movedEnd = new Date(moved.endAt);

    expect(movedStart.getDate()).toBe(11);
    expect(movedStart.getHours()).toBe(14);
    expect(movedEnd.getTime() - movedStart.getTime()).toBe(90 * 60 * 1000);
    expect(moved.rrule).toContain('FREQ=WEEKLY');
  });

  it('sorts expanded instances by date first, then all-day before timed on the same day', () => {
    const todayTimed = makeEvent({
      id: 'today_timed',
      title: '今天晚上聚餐',
      allDay: false,
      startAt: new Date(2026, 11, 8, 19, 0).toISOString(),
      endAt: new Date(2026, 11, 8, 21, 0).toISOString(),
    });
    const todayAllDay = makeEvent({
      id: 'today_allday',
      title: '今天全天活動',
      allDay: true,
      startAt: new Date(2026, 11, 8, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 8, 23, 59).toISOString(),
    });
    const tomorrowAllDay = makeEvent({
      id: 'tomorrow_allday',
      title: '明天全天活動',
      allDay: true,
      startAt: new Date(2026, 11, 9, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 9, 23, 59).toISOString(),
    });

    const sorted = expandEventsInRange(
      [tomorrowAllDay, todayTimed, todayAllDay],
      new Date(2026, 11, 8, 0, 0),
      new Date(2026, 11, 14, 23, 59)
    );

    expect(sorted.map((i) => i.event.id)).toEqual([
      'today_allday',
      'today_timed',
      'tomorrow_allday',
    ]);
  });

  it('skips dates listed in exdates when expanding a recurring event', () => {
    const start = new Date(2026, 11, 1, 10, 0);
    const end = new Date(2026, 11, 1, 11, 0);
    const ev = makeEvent({
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      rrule: buildRRuleString('weekly', start),
      exdates: ['2026-12-08', '2026-12-22'],
    });

    const instances = expandEventsInRange(
      [ev],
      new Date(2026, 11, 1, 0, 0),
      new Date(2026, 11, 31, 23, 59)
    );

    expect(instances.map((i) => i.start.getDate())).toEqual([1, 15, 29]);
  });
});
