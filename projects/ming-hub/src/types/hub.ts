export type NavTab = 'calendar' | 'overview' | 'health' | 'prompts';
export type CalendarViewMode = 'month' | 'week' | 'day';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

export interface SharedCalendar {
  id: string;
  name: string;
  color: string;
  inviteCode?: string;
  createdBy: string;
  memberIds: string[];
  createdAt: number;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description: string;
  location: string;
  startAt: string; // ISO string
  endAt: string;   // ISO string
  allDay: boolean;
  createdBy: string;
  createdByName: string;
  createdAt: number;
  updatedAt: number;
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

export type {
  GarminDaily,
  UserCheckin,
  UserSettings,
  DietStatus,
  TabId as VitalPulseTabId,
} from '../vitalpulse/types/health';
export { DEFAULT_USER_SETTINGS } from '../vitalpulse/types/health';

export interface AiSkill {
  id: string;
  name: string;
  category: string;
  source: string;
  description: string;
  triggerHint: string;
  path?: string;
  favorite: boolean;
  updatedAt: number;
}

export type PersonalSkillStatus = 'learning' | 'active' | 'completed';

export interface PersonalSkill {
  id: string;
  title: string;
  category: string;
  status: PersonalSkillStatus;
  progress: number; // 0-100
  nextMilestone: string;
  notes: string;
  updatedAt: number;
}

export type SlashCommandId =
  | 'none'
  | '/grill-me'
  | '/plan'
  | '/swarm'
  | '/boost'
  | '/goal'
  | '/learn'
  | '/browser';

export interface PromptTemplate {
  id: string;
  title: string;
  command: SlashCommandId;
  skillNames: string[];
  goal: string;
  context: string;
  constraints: string;
  expectedOutput: string;
  usageCount: number;
  updatedAt: number;
}

export interface PromptHistoryItem {
  id: string;
  command: SlashCommandId;
  skillNames: string[];
  preview: string;
  mode: 'structured' | 'draft';
  createdAt: number;
}

export const SLASH_COMMANDS: Array<{
  id: SlashCommandId;
  label: string;
  desc: string;
}> = [
  { id: 'none', label: '一般指令', desc: '直接執行任務，不加斜線前綴' },
  { id: '/grill-me', label: '/grill-me', desc: '互動式深度訪談，釐清需求與規格' },
  { id: '/plan', label: '/plan', desc: '先擬定詳細實作計畫，確認後再動工' },
  { id: '/swarm', label: '/swarm', desc: '多代理並行協作（大型新功能／重構）' },
  { id: '/boost', label: '/boost', desc: '深度架構思考、疑難雜症除錯與驗證' },
  { id: '/goal', label: '/goal', desc: '持續推進迭代直到建置與測試全過' },
  { id: '/learn', label: '/learn', desc: '將剛學到的偏好或踩雷經驗寫入 Skill' },
  { id: '/browser', label: '/browser', desc: '開啟瀏覽器進行實機 RWD 與操作驗證' },
];

export const DEFAULT_LIFESTYLE_TAGS = [
  '有氧復跑',
  '肌力訓練',
  '早睡達標',
  '加班高壓',
  '下午喝咖啡',
  '睡前伸展',
];
