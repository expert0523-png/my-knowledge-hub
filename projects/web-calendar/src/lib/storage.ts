import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, db, googleProvider, isFirebaseConfigured } from './firebase';
import { buildRRuleString } from './recurrence';
import type {
  ActivityItem,
  ActivityType,
  CalendarEvent,
  CalendarLabel,
  CalendarMemo,
  EventComment,
  SharedCalendar,
  UserProfile,
} from '../types/calendar';

const DEMO_STORAGE_KEY = 'treecal_demo_state_v1';
const DEMO_USER_KEY = 'treecal_demo_user_v1';

interface DemoState {
  calendars: SharedCalendar[];
  labels: CalendarLabel[];
  events: CalendarEvent[];
  comments: EventComment[];
  memos?: CalendarMemo[];
  activities?: ActivityItem[];
}

const demoListeners = new Set<() => void>();

function notifyDemo() {
  demoListeners.forEach((fn) => fn());
}

function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function createInitialDemoState(user: UserProfile): DemoState {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  const calId = 'cal_family_demo';
  const workCalId = 'cal_work_demo';

  const labels: CalendarLabel[] = [
    { id: 'lbl_family', calendarId: calId, name: '家庭日常', color: '#10b981' },
    { id: 'lbl_trip', calendarId: calId, name: '出遊聚餐', color: '#f59e0b' },
    { id: 'lbl_chore', calendarId: calId, name: '提醒待辦', color: '#3b82f6' },
    { id: 'lbl_anniv', calendarId: calId, name: '重要紀念', color: '#f43f5e' },
    { id: 'lbl_work_meet', calendarId: workCalId, name: '會議', color: '#8b5cf6' },
    { id: 'lbl_work_deploy', calendarId: workCalId, name: '維運排程', color: '#06b6d4' },
  ];

  const todayDinnerStart = new Date(y, m, d, 19, 0);
  const todayDinnerEnd = new Date(y, m, d, 21, 0);

  const weeklyShopStart = new Date(y, m, d, 10, 0);
  const weeklyShopEnd = new Date(y, m, d, 11, 30);

  const weekendTripStart = new Date(y, m, d + 2, 9, 0);
  const weekendTripEnd = new Date(y, m, d + 2, 18, 0);

  const monthlyBillStart = new Date(y, m, 15, 9, 0);
  const monthlyBillEnd = new Date(y, m, 15, 10, 0);

  const ev1Id = 'ev_demo_1';
  const ev2Id = 'ev_demo_2';
  const ev3Id = 'ev_demo_3';
  const ev4Id = 'ev_demo_4';

  const events: CalendarEvent[] = [
    {
      id: ev1Id,
      calendarId: calId,
      labelId: 'lbl_trip',
      title: '家人聚餐（日式燒肉）',
      description: '已訂位 4 人，記得帶折價券！',
      location: '台北市信義區松壽路',
      startAt: todayDinnerStart.toISOString(),
      endAt: todayDinnerEnd.toISOString(),
      allDay: false,
      rrule: null,
      createdBy: user.uid,
      createdByName: user.displayName,
      createdAt: Date.now() - 3600_000,
      updatedAt: Date.now() - 3600_000,
    },
    {
      id: ev2Id,
      calendarId: calId,
      labelId: 'lbl_family',
      title: '每週超市採買',
      description: '牛奶、雞蛋、青菜、水果',
      location: '全聯／Costco',
      startAt: weeklyShopStart.toISOString(),
      endAt: weeklyShopEnd.toISOString(),
      allDay: false,
      rrule: buildRRuleString('weekly', weeklyShopStart),
      createdBy: user.uid,
      createdByName: user.displayName,
      createdAt: Date.now() - 7200_000,
      updatedAt: Date.now() - 7200_000,
    },
    {
      id: ev3Id,
      calendarId: calId,
      labelId: 'lbl_anniv',
      title: '陽明山一日踏青',
      description: '看天氣狀況決定要不要帶雨具，早上 9 點出發',
      location: '陽明山擎天崗',
      startAt: weekendTripStart.toISOString(),
      endAt: weekendTripEnd.toISOString(),
      allDay: true,
      rrule: null,
      createdBy: user.uid,
      createdByName: user.displayName,
      createdAt: Date.now() - 1800_000,
      updatedAt: Date.now() - 1800_000,
    },
    {
      id: ev4Id,
      calendarId: calId,
      labelId: 'lbl_chore',
      title: '繳交水電與網路費',
      description: '確認自動扣款是否成功',
      location: '',
      startAt: monthlyBillStart.toISOString(),
      endAt: monthlyBillEnd.toISOString(),
      allDay: true,
      rrule: buildRRuleString('monthly', monthlyBillStart),
      createdBy: user.uid,
      createdByName: user.displayName,
      createdAt: Date.now() - 86400_000,
      updatedAt: Date.now() - 86400_000,
    },
  ];

  const comments: EventComment[] = [
    {
      id: 'cmt_demo_1',
      eventId: ev1Id,
      calendarId: calId,
      authorId: 'partner_demo',
      authorName: '家人 A',
      body: '我下班直接搭捷運過去，大約 18:50 到！',
      createdAt: Date.now() - 2400_000,
    },
    {
      id: 'cmt_demo_2',
      eventId: ev1Id,
      calendarId: calId,
      authorId: user.uid,
      authorName: user.displayName,
      body: '好喔，我先去櫃檯報到佔位 👌',
      createdAt: Date.now() - 1200_000,
    },
  ];

  const calendars: SharedCalendar[] = [
    {
      id: calId,
      name: '家庭共享日曆',
      color: '#10b981',
      inviteCode: 'FAM888',
      createdBy: user.uid,
      memberIds: [user.uid, 'partner_demo'],
      members: [
        { uid: user.uid, displayName: user.displayName, email: user.email, role: 'owner' },
        { uid: 'partner_demo', displayName: '家人 A', email: 'family@example.com', role: 'editor' },
      ],
      createdAt: Date.now() - 86400_000 * 7,
    },
    {
      id: workCalId,
      name: '工作／專案排程',
      color: '#3b82f6',
      inviteCode: 'WRK202',
      createdBy: user.uid,
      memberIds: [user.uid],
      members: [
        { uid: user.uid, displayName: user.displayName, email: user.email, role: 'owner' },
      ],
      createdAt: Date.now() - 86400_000 * 3,
    },
  ];

  const memos: CalendarMemo[] = [
    {
      id: 'memo_demo_1',
      calendarId: calId,
      title: '安排春節返鄉高鐵票',
      notes: '開放訂票當天早上搶票',
      checked: false,
      createdBy: user.uid,
      createdByName: user.displayName,
      createdAt: Date.now() - 5400_000,
    },
    {
      id: 'memo_demo_2',
      calendarId: calId,
      title: '預約冷氣清洗師傅',
      notes: '客廳 + 主臥共 2 台',
      checked: false,
      createdBy: 'partner_demo',
      createdByName: '家人 A',
      createdAt: Date.now() - 3600_000,
    },
  ];

  return { calendars, labels, events, comments, memos };
}

function loadDemoState(user: UserProfile): DemoState {
  const raw = localStorage.getItem(DEMO_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as DemoState;
      if (!parsed.memos) {
        const fresh = createInitialDemoState(user);
        parsed.memos = fresh.memos;
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      // reset corrupted local demo data
    }
  }
  const initial = createInitialDemoState(user);
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function saveDemoState(state: DemoState) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  notifyDemo();
}

// ============================================================
// Auth API
// ============================================================

export function subscribeAuth(callback: (user: UserProfile | null) => void): () => void {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        callback(null);
      } else {
        callback({
          uid: fbUser.uid,
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || '成員',
          email: fbUser.email || '',
          photoURL: fbUser.photoURL || undefined,
        });
      }
    });
  }

  // Demo mode auth
  const emitDemoUser = () => {
    const raw = localStorage.getItem(DEMO_USER_KEY);
    callback(raw ? (JSON.parse(raw) as UserProfile) : null);
  };
  emitDemoUser();
  demoListeners.add(emitDemoUser);
  return () => {
    demoListeners.delete(emitDemoUser);
  };
}

export async function signInWithGoogle(): Promise<void> {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    throw new Error('Firebase 尚未設定');
  }
  await signInWithPopup(auth, googleProvider);
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  if (!isFirebaseConfigured || !auth) throw new Error('Firebase 尚未設定');
  await signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string
): Promise<void> {
  if (!isFirebaseConfigured || !auth) throw new Error('Firebase 尚未設定');
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
}

export function enterDemoMode(displayName = 'Ming'): void {
  const user: UserProfile = {
    uid: 'demo_user_1',
    displayName,
    email: 'demo@treecal.local',
  };
  localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
  loadDemoState(user);
  notifyDemo();
}

export async function logoutUser(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
  } else {
    localStorage.removeItem(DEMO_USER_KEY);
    notifyDemo();
  }
}

// ============================================================
// Calendars API
// ============================================================

function deduplicateMembers(members: SharedCalendar['members']): SharedCalendar['members'] {
  const byUid = new Map<string, SharedCalendar['members'][number]>();
  for (const m of members) {
    const existing = byUid.get(m.uid);
    if (!existing || (existing.role !== 'owner' && m.role === 'owner')) {
      byUid.set(m.uid, m);
    }
  }
  return Array.from(byUid.values());
}

export function subscribeCalendars(
  user: UserProfile,
  callback: (calendars: SharedCalendar[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'calendars'),
      where('memberIds', 'array-contains', user.uid)
    );
    return onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Omit<SharedCalendar, 'id'>;
          return {
            id: d.id,
            ...data,
            members: deduplicateMembers(data.members ?? []),
          };
        })
        .sort((a, b) => a.createdAt - b.createdAt);
      callback(list);
    });
  }

  const emit = () => {
    const state = loadDemoState(user);
    callback(state.calendars);
  };
  emit();
  demoListeners.add(emit);
  return () => {
    demoListeners.delete(emit);
  };
}

export async function createCalendar(
  user: UserProfile,
  name: string,
  color: string
): Promise<string> {
  const inviteCode = makeInviteCode();
  const payload: Omit<SharedCalendar, 'id'> = {
    name: name.trim(),
    color,
    inviteCode,
    createdBy: user.uid,
    memberIds: [user.uid],
    members: [
      { uid: user.uid, displayName: user.displayName, email: user.email, role: 'owner' },
    ],
    createdAt: Date.now(),
  };

  const defaultLabels = [
    { name: '一般行程', color: '#10b981', order: 0 },
    { name: '工作待辦', color: '#3b82f6', order: 1 },
    { name: '重要提醒', color: '#f43f5e', order: 2 },
    { name: '出遊聚餐', color: '#f59e0b', order: 3 },
  ];

  if (isFirebaseConfigured && db) {
    const ref = await addDoc(collection(db, 'calendars'), payload);
    const firestore = db;
    await Promise.all([
      setDoc(doc(firestore, 'invites', inviteCode), {
        calendarId: ref.id,
        createdBy: user.uid,
      }),
      ...defaultLabels.map((lbl) =>
        addDoc(collection(firestore, 'calendars', ref.id, 'labels'), {
          calendarId: ref.id,
          name: lbl.name,
          color: lbl.color,
          order: lbl.order,
        })
      ),
    ]);
    return ref.id;
  }

  const state = loadDemoState(user);
  const newId = makeId('cal');
  state.calendars.push({ id: newId, ...payload });
  for (const lbl of defaultLabels) {
    state.labels.push({ id: makeId('lbl'), calendarId: newId, ...lbl });
  }
  saveDemoState(state);
  return newId;
}

export async function joinCalendarByInviteCode(
  user: UserProfile,
  rawCode: string
): Promise<{ calendar: SharedCalendar; alreadyMember: boolean }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) throw new Error('請輸入邀請碼');

  if (isFirebaseConfigured && db) {
    // Exact single-doc lookup by secret 12-char code (no collection listing!)
    const inviteSnap = await getDoc(doc(db, 'invites', code));
    if (!inviteSnap.exists()) {
      throw new Error('找不到此邀請碼對應的共享日曆，請確認是否輸入正確。');
    }
    const { calendarId } = inviteSnap.data() as { calendarId: string };

    // If user can already read the calendar, they are already a member -> do NOT re-append!
    try {
      const existingSnap = await getDoc(doc(db, 'calendars', calendarId));
      if (existingSnap.exists()) {
        const data = existingSnap.data() as Omit<SharedCalendar, 'id'>;
        if (data.memberIds?.includes(user.uid)) {
          return {
            calendar: {
              id: calendarId,
              ...data,
              members: deduplicateMembers(data.members ?? []),
            },
            alreadyMember: true,
          };
        }
      }
    } catch {
      // Permission denied means user is NOT a member yet -> proceed to join
    }

    await updateDoc(doc(db, 'calendars', calendarId), {
      memberIds: arrayUnion(user.uid),
      members: arrayUnion({
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        role: 'editor',
      }),
      lastJoinCode: code,
    });
    const calSnap = await getDoc(doc(db, 'calendars', calendarId));
    const calData = calSnap.data() as Omit<SharedCalendar, 'id'>;
    return {
      calendar: {
        id: calendarId,
        ...calData,
        members: deduplicateMembers(calData.members ?? []),
      },
      alreadyMember: false,
    };
  }

  const state = loadDemoState(user);
  const found = state.calendars.find((c) => c.inviteCode === code);
  if (!found) {
    throw new Error('找不到此邀請碼（展示模式可用 FAM888 或 WRK202）');
  }
  return { calendar: found, alreadyMember: true };
}

export async function removeCalendarMember(
  user: UserProfile,
  calendar: SharedCalendar,
  targetUid: string
): Promise<void> {
  if (targetUid === calendar.createdBy) {
    throw new Error('無法移除日曆建立者');
  }
  const nextMemberIds = calendar.memberIds.filter((id) => id !== targetUid);
  const nextMembers = deduplicateMembers(calendar.members).filter((m) => m.uid !== targetUid);

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'calendars', calendar.id), {
      memberIds: nextMemberIds,
      members: nextMembers,
    });
    return;
  }

  const state = loadDemoState(user);
  state.calendars = state.calendars.map((c) =>
    c.id === calendar.id ? { ...c, memberIds: nextMemberIds, members: nextMembers } : c
  );
  saveDemoState(state);
}

export async function regenerateInviteCode(
  user: UserProfile,
  calendar: SharedCalendar
): Promise<string> {
  const nextCode = makeInviteCode();
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'invites', nextCode), {
      calendarId: calendar.id,
      createdBy: user.uid,
    });
    await updateDoc(doc(db, 'calendars', calendar.id), {
      inviteCode: nextCode,
    });
    try {
      await deleteDoc(doc(db, 'invites', calendar.inviteCode));
    } catch {
      // ignore if old invite doc did not exist
    }
    return nextCode;
  }

  const state = loadDemoState(user);
  state.calendars = state.calendars.map((c) =>
    c.id === calendar.id ? { ...c, inviteCode: nextCode } : c
  );
  saveDemoState(state);
  return nextCode;
}

export async function updateCalendar(
  user: UserProfile,
  calendarId: string,
  name: string,
  color: string
): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'calendars', calendarId), { name: trimmed, color });
    return;
  }
  const state = loadDemoState(user);
  state.calendars = state.calendars.map((c) =>
    c.id === calendarId ? { ...c, name: trimmed, color } : c
  );
  saveDemoState(state);
}

export async function deleteCalendar(
  user: UserProfile,
  calendar: SharedCalendar
): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await deleteDoc(doc(db, 'invites', calendar.inviteCode));
    } catch {
      // ignore if invite doc already removed
    }
    await deleteDoc(doc(db, 'calendars', calendar.id));
    return;
  }
  const state = loadDemoState(user);
  state.calendars = state.calendars.filter((c) => c.id !== calendar.id);
  state.labels = state.labels.filter((l) => l.calendarId !== calendar.id);
  state.events = state.events.filter((e) => e.calendarId !== calendar.id);
  state.comments = state.comments.filter((c) => c.calendarId !== calendar.id);
  state.memos = (state.memos ?? []).filter((m) => m.calendarId !== calendar.id);
  saveDemoState(state);
}

// ============================================================
// Labels API
// ============================================================

const DEFAULT_LABEL_ORDER: Record<string, number> = {
  一般行程: 0,
  工作待辦: 1,
  重要提醒: 2,
  出遊聚餐: 3,
};

function sortLabels(labels: CalendarLabel[]): CalendarLabel[] {
  return [...labels].sort((a, b) => {
    const orderA = a.order ?? DEFAULT_LABEL_ORDER[a.name] ?? 1000;
    const orderB = b.order ?? DEFAULT_LABEL_ORDER[b.name] ?? 1000;
    if (orderA !== orderB) return orderA - orderB;
    return a.name.localeCompare(b.name, 'zh-Hant');
  });
}

export function subscribeLabels(
  user: UserProfile,
  calendarId: string,
  callback: (labels: CalendarLabel[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const ref = collection(db, 'calendars', calendarId, 'labels');
    return onSnapshot(
      ref,
      (snap) => {
        callback(
          sortLabels(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CalendarLabel, 'id'>) }))
          )
        );
      },
      (err) => {
        console.warn('subscribeLabels error:', err.message);
      }
    );
  }

  const emit = () => {
    const state = loadDemoState(user);
    callback(sortLabels(state.labels.filter((l) => l.calendarId === calendarId)));
  };
  emit();
  demoListeners.add(emit);
  return () => {
    demoListeners.delete(emit);
  };
}

export async function createLabel(
  user: UserProfile,
  calendarId: string,
  name: string,
  color: string
): Promise<void> {
  const order = Date.now();
  if (isFirebaseConfigured && db) {
    await addDoc(collection(db, 'calendars', calendarId, 'labels'), {
      calendarId,
      name: name.trim(),
      color,
      order,
    });
    return;
  }
  const state = loadDemoState(user);
  state.labels.push({ id: makeId('lbl'), calendarId, name: name.trim(), color, order });
  saveDemoState(state);
}

export async function updateLabel(
  user: UserProfile,
  calendarId: string,
  labelId: string,
  name: string,
  color: string
): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'calendars', calendarId, 'labels', labelId), {
      name: trimmed,
      color,
    });
    return;
  }
  const state = loadDemoState(user);
  state.labels = state.labels.map((l) =>
    l.id === labelId ? { ...l, name: trimmed, color } : l
  );
  saveDemoState(state);
}

export async function deleteLabel(
  user: UserProfile,
  calendarId: string,
  labelId: string
): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'calendars', calendarId, 'labels', labelId));
    return;
  }
  const state = loadDemoState(user);
  state.labels = state.labels.filter((l) => l.id !== labelId);
  saveDemoState(state);
}

// ============================================================
// Events API
// ============================================================

export function subscribeEvents(
  user: UserProfile,
  calendarId: string,
  callback: (events: CalendarEvent[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const ref = collection(db, 'calendars', calendarId, 'events');
    return onSnapshot(
      ref,
      (snap) => {
        callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CalendarEvent, 'id'>) })));
      },
      (err) => {
        console.warn('subscribeEvents error:', err.message);
      }
    );
  }

  const emit = () => {
    const state = loadDemoState(user);
    callback(state.events.filter((e) => e.calendarId === calendarId));
  };
  emit();
  demoListeners.add(emit);
  return () => {
    demoListeners.delete(emit);
  };
}

export async function saveEvent(
  user: UserProfile,
  calendarId: string,
  input: Omit<CalendarEvent, 'id' | 'calendarId' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const now = Date.now();
  if (isFirebaseConfigured && db) {
    if (existingId) {
      await setDoc(
        doc(db, 'calendars', calendarId, 'events', existingId),
        { ...input, updatedAt: now },
        { merge: true }
      );
      return existingId;
    }
    const ref = await addDoc(collection(db, 'calendars', calendarId, 'events'), {
      ...input,
      calendarId,
      createdBy: user.uid,
      createdByName: user.displayName,
      createdAt: now,
      updatedAt: now,
    });
    return ref.id;
  }

  const state = loadDemoState(user);
  if (existingId) {
    state.events = state.events.map((e) =>
      e.id === existingId ? { ...e, ...input, updatedAt: now } : e
    );
    saveDemoState(state);
    return existingId;
  }

  const newId = makeId('ev');
  state.events.push({
    ...input,
    id: newId,
    calendarId,
    createdBy: user.uid,
    createdByName: user.displayName,
    createdAt: now,
    updatedAt: now,
  });
  saveDemoState(state);
  return newId;
}

export async function deleteEvent(
  user: UserProfile,
  calendarId: string,
  eventId: string
): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'calendars', calendarId, 'events', eventId));
    return;
  }
  const state = loadDemoState(user);
  state.events = state.events.filter((e) => e.id !== eventId);
  state.comments = state.comments.filter((c) => c.eventId !== eventId);
  saveDemoState(state);
}

/**
 * Excludes a single date ('yyyy-MM-dd') from a recurring event's expansion.
 */
export async function addEventExdate(
  user: UserProfile,
  calendarId: string,
  eventId: string,
  dateKey: string
): Promise<void> {
  const now = Date.now();
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'calendars', calendarId, 'events', eventId), {
      exdates: arrayUnion(dateKey),
      updatedAt: now,
    });
    return;
  }
  const state = loadDemoState(user);
  state.events = state.events.map((e) => {
    if (e.id !== eventId) return e;
    const prev = e.exdates ?? [];
    return {
      ...e,
      exdates: prev.includes(dateKey) ? prev : [...prev, dateKey],
      updatedAt: now,
    };
  });
  saveDemoState(state);
}

// ============================================================
// Event Comments API (TimeTree-style chat under each event)
// ============================================================

export function subscribeEventComments(
  user: UserProfile,
  calendarId: string,
  eventId: string,
  callback: (comments: EventComment[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'calendars', calendarId, 'events', eventId, 'comments'),
      orderBy('createdAt', 'asc')
    );
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventComment, 'id'>) })));
    });
  }

  const emit = () => {
    const state = loadDemoState(user);
    callback(
      state.comments
        .filter((c) => c.calendarId === calendarId && c.eventId === eventId)
        .sort((a, b) => a.createdAt - b.createdAt)
    );
  };
  emit();
  demoListeners.add(emit);
  return () => {
    demoListeners.delete(emit);
  };
}

export async function addEventComment(
  user: UserProfile,
  calendarId: string,
  eventId: string,
  body: string,
  eventTitle?: string,
  eventDateKey?: string
): Promise<void> {
  const trimmed = body.trim();
  if (!trimmed) return;
  const payload: Omit<EventComment, 'id'> = {
    eventId,
    calendarId,
    authorId: user.uid,
    authorName: user.displayName,
    body: trimmed,
    createdAt: Date.now(),
  };

  if (isFirebaseConfigured && db) {
    await addDoc(
      collection(db, 'calendars', calendarId, 'events', eventId, 'comments'),
      payload
    );
    void logActivity(user, calendarId, {
      type: 'comment_added',
      targetId: eventId,
      targetTitle: eventTitle || '行程留言',
      targetDate: eventDateKey,
      detail: trimmed.slice(0, 60),
    });
    return;
  }

  const state = loadDemoState(user);
  state.comments.push({ id: makeId('cmt'), ...payload });
  saveDemoState(state);
  void logActivity(user, calendarId, {
    type: 'comment_added',
    targetId: eventId,
    targetTitle: eventTitle || '行程留言',
    targetDate: eventDateKey,
    detail: trimmed.slice(0, 60),
  });
}

export async function deleteEventComment(
  user: UserProfile,
  calendarId: string,
  eventId: string,
  commentId: string
): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(
      doc(db, 'calendars', calendarId, 'events', eventId, 'comments', commentId)
    );
    return;
  }
  const state = loadDemoState(user);
  state.comments = state.comments.filter((c) => c.id !== commentId);
  saveDemoState(state);
}

// ============================================================
// Keep Memos / Unscheduled Todos API
// ============================================================

export function subscribeMemos(
  user: UserProfile,
  calendarId: string,
  callback: (memos: CalendarMemo[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'calendars', calendarId, 'memos'),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(
      q,
      (snap) => {
        callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CalendarMemo, 'id'>) })));
      },
      (err) => {
        console.warn('subscribeMemos error:', err.message);
      }
    );
  }

  const emit = () => {
    const state = loadDemoState(user);
    const list = (state.memos ?? [])
      .filter((m) => m.calendarId === calendarId)
      .sort((a, b) => Number(a.checked) - Number(b.checked) || b.createdAt - a.createdAt);
    callback(list);
  };
  emit();
  demoListeners.add(emit);
  return () => {
    demoListeners.delete(emit);
  };
}

export async function createMemo(
  user: UserProfile,
  calendarId: string,
  title: string,
  notes: string
): Promise<void> {
  const payload: Omit<CalendarMemo, 'id'> = {
    calendarId,
    title: title.trim(),
    notes: notes.trim(),
    checked: false,
    createdBy: user.uid,
    createdByName: user.displayName,
    createdAt: Date.now(),
  };

  if (isFirebaseConfigured && db) {
    await addDoc(collection(db, 'calendars', calendarId, 'memos'), payload);
    return;
  }
  const state = loadDemoState(user);
  state.memos = [...(state.memos ?? []), { id: makeId('memo'), ...payload }];
  saveDemoState(state);
}

export async function toggleMemo(
  user: UserProfile,
  calendarId: string,
  memoId: string,
  checked: boolean
): Promise<void> {
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'calendars', calendarId, 'memos', memoId), { checked });
    return;
  }
  const state = loadDemoState(user);
  state.memos = (state.memos ?? []).map((m) =>
    m.id === memoId ? { ...m, checked } : m
  );
  saveDemoState(state);
}

export async function deleteMemo(
  user: UserProfile,
  calendarId: string,
  memoId: string
): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'calendars', calendarId, 'memos', memoId));
    return;
  }
  const state = loadDemoState(user);
  state.memos = (state.memos ?? []).filter((m) => m.id !== memoId);
  saveDemoState(state);
}

// ============================================================
// Activity Feed API (TimeTree-style change log)
// ============================================================

export function subscribeActivities(
  user: UserProfile,
  calendarId: string,
  callback: (activities: ActivityItem[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'calendars', calendarId, 'activities'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    return onSnapshot(
      q,
      (snap) => {
        callback(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ActivityItem, 'id'>),
          }))
        );
      },
      (err) => {
        console.warn('subscribeActivities error:', err.message);
      }
    );
  }

  const emit = () => {
    const state = loadDemoState(user);
    const list = (state.activities ?? [])
      .filter((a) => a.calendarId === calendarId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 50);
    callback(list);
  };
  emit();
  demoListeners.add(emit);
  return () => {
    demoListeners.delete(emit);
  };
}

export async function logActivity(
  user: UserProfile,
  calendarId: string,
  entry: {
    type: ActivityType;
    targetId?: string;
    targetTitle: string;
    targetDate?: string;
    detail?: string;
  }
): Promise<void> {
  const payload: Omit<ActivityItem, 'id'> = {
    calendarId,
    type: entry.type,
    actorUid: user.uid,
    actorName: user.displayName,
    targetTitle: entry.targetTitle,
    createdAt: Date.now(),
    ...(entry.targetId ? { targetId: entry.targetId } : {}),
    ...(entry.targetDate ? { targetDate: entry.targetDate } : {}),
    ...(entry.detail ? { detail: entry.detail } : {}),
  };

  try {
    if (isFirebaseConfigured && db) {
      await addDoc(collection(db, 'calendars', calendarId, 'activities'), payload);
      return;
    }
    const state = loadDemoState(user);
    state.activities = [
      { id: makeId('act'), ...payload },
      ...(state.activities ?? []),
    ].slice(0, 100);
    saveDemoState(state);
  } catch (err) {
    console.warn('logActivity skipped:', err);
  }
}

export async function clearActivities(
  user: UserProfile,
  calendarIds: string[]
): Promise<void> {
  if (calendarIds.length === 0) return;

  if (isFirebaseConfigured && db) {
    const firestore = db;
    await Promise.all(
      calendarIds.map(async (calId) => {
        const snap = await getDocs(collection(firestore, 'calendars', calId, 'activities'));
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      })
    );
    return;
  }

  const calSet = new Set(calendarIds);
  const state = loadDemoState(user);
  state.activities = (state.activities ?? []).filter((a) => !calSet.has(a.calendarId));
  saveDemoState(state);
}
