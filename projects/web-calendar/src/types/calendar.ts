export type ViewMode = 'month' | 'week' | 'day';

export type AppTheme = 'modern' | 'glass' | 'editorial' | 'contrast';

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
    id: 'glass',
    name: '毛玻璃工作室',
    desc: '薄荷藍綠柔光漸層與半透明磨砂面板',
    swatches: ['#e0f2fe', '#10b981', '#a7f3d0'],
  },
  {
    id: 'editorial',
    name: '手帳紙感',
    desc: '溫潤典藏暖紙、襯線字體與森林綠',
    swatches: ['#FAF8F5', '#4A7C59', '#F3EFEA'],
  },
  {
    id: 'contrast',
    name: '高對比效率',
    desc: '深曜石黑側欄、銳利純白格線與等寬數字',
    swatches: ['#0F172A', '#10B981', '#ffffff'],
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
  reminderMinutes?: number | null; // null/undefined = no reminder; 0, 10, 30, 60, 1440
  sentReminders?: string[];        // 'yyyy-MM-dd' occurrence keys already pushed by scheduler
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

export const REMINDER_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: '不提醒' },
  { value: 0, label: '準時提醒' },
  { value: 10, label: '10 分鐘前' },
  { value: 30, label: '30 分鐘前' },
  { value: 60, label: '1 小時前' },
  { value: 1440, label: '1 天前' },
];

export function formatReminderLabel(minutes?: number | null): string | null {
  if (minutes === null || minutes === undefined) return null;
  return REMINDER_OPTIONS.find((o) => o.value === minutes)?.label ?? `${minutes} 分鐘前`;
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
