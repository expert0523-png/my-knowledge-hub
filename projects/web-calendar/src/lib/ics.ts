import type { CalendarEvent } from '../types/calendar';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsDateUtc(date: Date): string {
  return (
    date.getUTCFullYear() +
    pad2(date.getUTCMonth() + 1) +
    pad2(date.getUTCDate()) +
    'T' +
    pad2(date.getUTCHours()) +
    pad2(date.getUTCMinutes()) +
    pad2(date.getUTCSeconds()) +
    'Z'
  );
}

function formatIcsDateOnly(date: Date): string {
  return (
    date.getFullYear() +
    pad2(date.getMonth() + 1) +
    pad2(date.getDate())
  );
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function unescapeIcsText(text: string): string {
  return text
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

export function exportEventsToIcs(
  calendarName: string,
  events: CalendarEvent[]
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TreeCal//Web Calendar//ZH-TW',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  const stamp = formatIcsDateUtc(new Date());

  for (const ev of events) {
    const start = new Date(ev.startAt);
    const end = new Date(ev.endAt);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@treecal`);
    lines.push(`DTSTAMP:${stamp}`);

    if (ev.allDay) {
      // RFC 5545 DTEND for VALUE=DATE is exclusive (next day)
      const nextDay = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(start)}`);
      lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(nextDay)}`);
    } else {
      lines.push(`DTSTART:${formatIcsDateUtc(start)}`);
      lines.push(`DTEND:${formatIcsDateUtc(end)}`);
    }

    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.location) lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    if (ev.description) lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);

    if (ev.rrule) {
      const ruleLine = ev.rrule
        .split('\n')
        .find((l) => l.startsWith('RRULE:'));
      if (ruleLine) lines.push(ruleLine);
    }

    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export interface ImportedEventDraft {
  title: string;
  description: string;
  location: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  rrule: string | null;
}

function parseIcsDateValue(rawValue: string): { date: Date; allDay: boolean } | null {
  const val = rawValue.trim();
  // YYYYMMDD (all-day)
  if (/^\d{8}$/.test(val)) {
    const y = Number(val.slice(0, 4));
    const m = Number(val.slice(4, 6)) - 1;
    const d = Number(val.slice(6, 8));
    return { date: new Date(y, m, d, 0, 0, 0), allDay: true };
  }
  // YYYYMMDDTHHMMSS(Z?)
  const match = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (match) {
    const [, ys, ms, ds, hs, mins, ss, z] = match;
    const date = z
      ? new Date(Date.UTC(+ys, +ms - 1, +ds, +hs, +mins, +ss))
      : new Date(+ys, +ms - 1, +ds, +hs, +mins, +ss);
    return { date, allDay: false };
  }
  return null;
}

export function parseIcsEvents(icsText: string): ImportedEventDraft[] {
  // Unfold RFC 5545 folded lines (CRLF + space/tab)
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const results: ImportedEventDraft[] = [];
  let inEvent = false;
  let props: Record<string, string> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      props = {};
      continue;
    }
    if (line === 'END:VEVENT' && inEvent) {
      inEvent = false;
      const startParsed = props.DTSTART ? parseIcsDateValue(props.DTSTART) : null;
      if (!startParsed) continue;

      const endParsed = props.DTEND ? parseIcsDateValue(props.DTEND) : null;
      let endDate: Date;
      if (endParsed) {
        if (startParsed.allDay && endParsed.allDay) {
          // RFC 5545 exclusive DTEND -> inclusive 23:59:59 of previous day
          endDate = new Date(
            endParsed.date.getFullYear(),
            endParsed.date.getMonth(),
            endParsed.date.getDate() - 1,
            23,
            59,
            59
          );
          if (endDate < startParsed.date) {
            endDate = new Date(
              startParsed.date.getFullYear(),
              startParsed.date.getMonth(),
              startParsed.date.getDate(),
              23,
              59,
              59
            );
          }
        } else {
          endDate = endParsed.date;
        }
      } else {
        endDate = startParsed.allDay
          ? new Date(
              startParsed.date.getFullYear(),
              startParsed.date.getMonth(),
              startParsed.date.getDate(),
              23,
              59,
              59
            )
          : new Date(startParsed.date.getTime() + 60 * 60 * 1000);
      }

      results.push({
        title: unescapeIcsText(props.SUMMARY || '匯入行程'),
        description: unescapeIcsText(props.DESCRIPTION || ''),
        location: unescapeIcsText(props.LOCATION || ''),
        startAt: startParsed.date.toISOString(),
        endAt: endDate.toISOString(),
        allDay: startParsed.allDay,
        rrule: props.RRULE ? `RRULE:${props.RRULE}` : null,
      });
      continue;
    }

    if (inEvent) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const keyPart = line.slice(0, idx).split(';')[0].toUpperCase();
      const valPart = line.slice(idx + 1);
      props[keyPart] = valPart;
    }
  }

  return results;
}
