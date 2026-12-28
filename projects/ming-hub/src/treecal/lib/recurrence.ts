import { RRule, rrulestr } from 'rrule';
import type { CalendarEvent, CalendarLabel, EventInstance, RecurrencePreset } from '../types/calendar';

export function buildRRuleString(
  preset: RecurrencePreset,
  startDate: Date,
  untilDate?: Date | null
): string | null {
  if (preset === 'none') return null;

  const freqMap: Record<Exclude<RecurrencePreset, 'none'>, number> = {
    daily: RRule.DAILY,
    weekly: RRule.WEEKLY,
    monthly: RRule.MONTHLY,
    yearly: RRule.YEARLY,
  };

  const options: Partial<ConstructorParameters<typeof RRule>[0]> = {
    freq: freqMap[preset],
    dtstart: startDate,
  };

  if (untilDate) {
    const endOfUntil = new Date(untilDate);
    endOfUntil.setHours(23, 59, 59, 999);
    options.until = endOfUntil;
  }

  return new RRule(options).toString();
}

export function parseRecurrencePreset(rruleString: string | null): {
  preset: RecurrencePreset;
  until: string;
} {
  if (!rruleString) return { preset: 'none', until: '' };
  try {
    const rule = rrulestr(rruleString);
    const freq = rule.options.freq;
    let preset: RecurrencePreset = 'none';
    if (freq === RRule.DAILY) preset = 'daily';
    else if (freq === RRule.WEEKLY) preset = 'weekly';
    else if (freq === RRule.MONTHLY) preset = 'monthly';
    else if (freq === RRule.YEARLY) preset = 'yearly';

    const until = rule.options.until
      ? rule.options.until.toISOString().slice(0, 10)
      : '';
    return { preset, until };
  } catch {
    return { preset: 'none', until: '' };
  }
}

export function describeRRule(rruleString: string | null): string {
  if (!rruleString) return '不重複';
  const { preset, until } = parseRecurrencePreset(rruleString);
  const labelMap: Record<RecurrencePreset, string> = {
    none: '不重複',
    daily: '每天重複',
    weekly: '每週重複',
    monthly: '每月重複',
    yearly: '每年重複',
  };
  return until ? `${labelMap[preset]}（至 ${until}）` : labelMap[preset];
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Expands both single and recurring CalendarEvents into concrete EventInstances
 * overlapping [rangeStart, rangeEnd].
 */
export function expandEventsInRange(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date
): EventInstance[] {
  const instances: EventInstance[] = [];

  for (const event of events) {
    const baseStart = new Date(event.startAt);
    const baseEnd = new Date(event.endAt);
    const durationMs = Math.max(0, baseEnd.getTime() - baseStart.getTime());

    if (!event.rrule) {
      if (baseEnd >= rangeStart && baseStart <= rangeEnd) {
        instances.push({
          instanceId: `${event.id}_${baseStart.toISOString()}`,
          event,
          start: baseStart,
          end: baseEnd,
          isRecurring: false,
        });
      }
      continue;
    }

    try {
      const rule = rrulestr(event.rrule, { dtstart: baseStart });
      // Pad search window back by event duration so multi-day occurrences starting before rangeStart still appear
      const searchStart = new Date(rangeStart.getTime() - durationMs);
      const dates = rule.between(searchStart, rangeEnd, true);
      const exSet = event.exdates?.length ? new Set(event.exdates) : null;

      for (const occurrenceStart of dates) {
        if (exSet && exSet.has(toLocalDateKey(occurrenceStart))) continue;
        const occurrenceEnd = new Date(occurrenceStart.getTime() + durationMs);
        if (occurrenceEnd >= rangeStart && occurrenceStart <= rangeEnd) {
          instances.push({
            instanceId: `${event.id}_${occurrenceStart.toISOString()}`,
            event,
            start: occurrenceStart,
            end: occurrenceEnd,
            isRecurring: true,
          });
        }
      }
    } catch {
      // Fallback to single occurrence if an invalid rrule is stored
      if (baseEnd >= rangeStart && baseStart <= rangeEnd) {
        instances.push({
          instanceId: `${event.id}_${baseStart.toISOString()}`,
          event,
          start: baseStart,
          end: baseEnd,
          isRecurring: false,
        });
      }
    }
  }

  return instances.sort((a, b) => {
    const dayA =
      a.start.getFullYear() * 10000 + (a.start.getMonth() + 1) * 100 + a.start.getDate();
    const dayB =
      b.start.getFullYear() * 10000 + (b.start.getMonth() + 1) * 100 + b.start.getDate();
    if (dayA !== dayB) return dayA - dayB;
    if (a.event.allDay !== b.event.allDay) return a.event.allDay ? -1 : 1;
    return a.start.getTime() - b.start.getTime();
  });
}

export function filterEventsByQuery(
  events: CalendarEvent[],
  query: string,
  labels: CalendarLabel[]
): CalendarEvent[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const labelMap = new Map(labels.map((l) => [l.id, l.name.toLowerCase()]));

  return events
    .filter((ev) => {
      const labelName = labelMap.get(ev.labelId) ?? '';
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        labelName.includes(q)
      );
    })
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
}

/**
 * Computes updated startAt, endAt, and rrule when an event (or one of its
 * recurring instances) is dragged onto a new target date (and optional hour).
 */
export function computeRescheduledEvent(
  event: CalendarEvent,
  fromInstanceStart: Date,
  targetDay: Date,
  targetHour?: number
): { startAt: string; endAt: string; rrule: string | null } {
  const baseStart = new Date(event.startAt);
  const baseEnd = new Date(event.endAt);
  const durationMs = Math.max(0, baseEnd.getTime() - baseStart.getTime());

  const fromMidnight = new Date(
    fromInstanceStart.getFullYear(),
    fromInstanceStart.getMonth(),
    fromInstanceStart.getDate()
  );
  const targetMidnight = new Date(
    targetDay.getFullYear(),
    targetDay.getMonth(),
    targetDay.getDate()
  );
  const deltaDays = Math.round(
    (targetMidnight.getTime() - fromMidnight.getTime()) / (24 * 60 * 60 * 1000)
  );

  const newStart = new Date(baseStart);
  newStart.setDate(newStart.getDate() + deltaDays);

  if (typeof targetHour === 'number' && !event.allDay) {
    newStart.setHours(targetHour, baseStart.getMinutes(), 0, 0);
  }

  const newEnd = new Date(newStart.getTime() + durationMs);

  let newRRule = event.rrule;
  if (event.rrule) {
    const { preset, until } = parseRecurrencePreset(event.rrule);
    newRRule = buildRRuleString(
      preset,
      newStart,
      until ? new Date(`${until}T23:59:59`) : null
    );
  }

  return {
    startAt: newStart.toISOString(),
    endAt: newEnd.toISOString(),
    rrule: newRRule,
  };
}
