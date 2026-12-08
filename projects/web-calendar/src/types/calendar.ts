export type ViewMode = 'month' | 'week' | 'day';

export type AppTheme = 'modern' | 'ocean' | 'minimal' | 'pastel';

export interface ThemeOption {
  id: AppTheme;
  name: string;
  desc: string;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'modern',
    name: '清爽現代',
    desc: '俐落圓角、經典 TimeTree 翠綠',
    swatches: ['#ffffff', '#10b981', '#f1f5f9'],
  },
  {
    id: 'ocean',
    name: '經典商務藍',
    desc: 'Google / Apple 風格俐落海藍配色',
    swatches: ['#f8fafc', '#2563eb', '#dbeafe'],
  },
  {
    id: 'minimal',
    name: '日系極簡',
    desc: '無印暖紙感、極細線條與低彩度',
    swatches: ['#f7f6f2', '#57534e', '#d6d3d1'],
  },
  {
    id: 'pastel',
    name: '柔和粉彩',
    desc: '療癒薰衣草與蜜桃柔色大圓角',
    swatches: ['#fdf4ff', '#a855f7', '#fbcfe8'],
  },
];

export type RecurrencePreset = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

export interface CalendarMember {
  uid: string;
  displayName: string;
  email: string;
  role: 'owner' | 'editor' | 'viewer';
}

export interface SharedCalendar {
  id: string;
  name: string;
  color: string;
  inviteCode: string;
  createdBy: string;
  memberIds: string[];
  members: CalendarMember[];
  createdAt: number;
}

export interface CalendarLabel {
  id: string;
  calendarId: string;
  name: string;
  color: string;
  order?: number;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  labelId: string;
  title: string;
  description: string;
  location: string;
  startAt: string; // ISO string
  endAt: string;   // ISO string
  allDay: boolean;
  rrule: string | null; // RFC 5545 RRULE string
  exdates?: string[];   // 'yyyy-MM-dd' local date keys excluded from rrule
  createdBy: string;
  createdByName: string;
  createdAt: number;
  updatedAt: number;
}

/** An expanded occurrence of a CalendarEvent (either single or from an RRULE). */
export interface EventInstance {
  instanceId: string;
  event: CalendarEvent;
  start: Date;
  end: Date;
  isRecurring: boolean;
}

export interface EventComment {
  id: string;
  eventId: string;
  calendarId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: number;
}

export type ActivityType =
  | 'event_created'
  | 'event_updated'
  | 'event_deleted'
  | 'comment_added'
  | 'memo_created'
  | 'memo_toggled';

export interface ActivityItem {
  id: string;
  calendarId: string;
  type: ActivityType;
  actorUid: string;
  actorName: string;
  targetId?: string;
  targetTitle: string;
  targetDate?: string; // 'yyyy-MM-dd' for jumping directly to event date
  detail?: string;
  createdAt: number;
}

export interface CalendarMemo {
  id: string;
  calendarId: string;
  title: string;
  notes: string;
  checked: boolean;
  createdBy: string;
  createdByName: string;
  createdAt: number;
}

export const PRESET_COLORS = [
  '#10b981', // Emerald (TimeTree green)
  '#3b82f6', // Blue
  '#f59e0b', // Amber
  '#f43f5e', // Rose
  '#8b5cf6', // Violet
  '#06b6d4', // Cyan
  '#ec4899', // Pink
  '#64748b', // Slate
];
