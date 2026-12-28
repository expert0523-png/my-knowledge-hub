import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseConfigured,
  isOwnerEmail,
  signInWithGoogle,
  signOutGoogle,
} from '../lib/firebase';
import {
  createDemoAiSkills,
  createDemoCalendars,
  createDemoEvents,
  createDemoMemos,
  createDemoPersonalSkills,
  createDemoPromptTemplates,
} from '../lib/demoData';
import { generateDemoDataset } from '../vitalpulse/lib/demoData';
import {
  DEFAULT_USER_SETTINGS,
  type AiSkill,
  type CalendarEvent,
  type CalendarMemo,
  type GarminDaily,
  type PersonalSkill,
  type PromptHistoryItem,
  type PromptTemplate,
  type SharedCalendar,
  type UserCheckin,
  type UserProfile,
  type UserSettings,
} from '../types/hub';

const STORAGE_KEY = 'minghub_demo_state_v1';
const GEMINI_KEY_STORAGE = 'minghub_gemini_api_key';

interface PersistedDemoState {
  calendars: SharedCalendar[];
  events: CalendarEvent[];
  memos: CalendarMemo[];
  garminDays: GarminDaily[];
  checkins: UserCheckin[];
  healthSettings: UserSettings;
  aiSkills: AiSkill[];
  personalSkills: PersonalSkill[];
  promptTemplates: PromptTemplate[];
  promptHistory: PromptHistoryItem[];
}

function loadDemoState(): PersistedDemoState {
  const vpDemo = generateDemoDataset();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
      // Upgrade to 60-day VitalPulse demo dataset if older 30-day seed had no health_snapshots
      const hasRichVp =
        (parsed.garminDays?.length ?? 0) >= 45 &&
        Boolean(parsed.healthSettings?.target_weight_kg);
      return {
        calendars: parsed.calendars?.length ? parsed.calendars : createDemoCalendars(),
        events: parsed.events ?? createDemoEvents(),
        memos: parsed.memos ?? createDemoMemos(),
        garminDays: hasRichVp ? parsed.garminDays! : vpDemo.garmin,
        checkins: hasRichVp && parsed.checkins ? parsed.checkins : vpDemo.checkins,
        healthSettings: parsed.healthSettings ?? vpDemo.settings,
        aiSkills: parsed.aiSkills?.length ? parsed.aiSkills : createDemoAiSkills(),
        personalSkills: parsed.personalSkills?.length
          ? parsed.personalSkills
          : createDemoPersonalSkills(),
        promptTemplates: parsed.promptTemplates?.length
          ? parsed.promptTemplates
          : createDemoPromptTemplates(),
        promptHistory: parsed.promptHistory ?? [],
      };
    }
  } catch {
    // Fallback to fresh demo seed
  }
  return {
    calendars: createDemoCalendars(),
    events: createDemoEvents(),
    memos: createDemoMemos(),
    garminDays: vpDemo.garmin,
    checkins: vpDemo.checkins,
    healthSettings: vpDemo.settings,
    aiSkills: createDemoAiSkills(),
    personalSkills: createDemoPersonalSkills(),
    promptTemplates: createDemoPromptTemplates(),
    promptHistory: [],
  };
}

export function useHubStore() {
  const [user, setUser] = useState<UserProfile | null>(
    isFirebaseConfigured
      ? null
      : {
          uid: 'demo-owner',
          displayName: 'Ming',
          email: 'expert0523@gmail.com',
        }
  );
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);

  const initialDemo = useMemo(() => loadDemoState(), []);
  const [calendars, setCalendars] = useState<SharedCalendar[]>(initialDemo.calendars);
  const [visibleCalendarIds, setVisibleCalendarIds] = useState<string[]>(() =>
    initialDemo.calendars.map((c) => c.id)
  );
  const [events, setEvents] = useState<CalendarEvent[]>(initialDemo.events);
  const [memos, setMemos] = useState<CalendarMemo[]>(initialDemo.memos);
  const [garminDays, setGarminDays] = useState<GarminDaily[]>(initialDemo.garminDays);
  const [checkins, setCheckins] = useState<UserCheckin[]>(initialDemo.checkins);
  const [healthSettings, setHealthSettings] = useState<UserSettings>(
    initialDemo.healthSettings || DEFAULT_USER_SETTINGS
  );
  const [aiSkills, setAiSkills] = useState<AiSkill[]>(initialDemo.aiSkills);
  const [personalSkills, setPersonalSkills] = useState<PersonalSkill[]>(initialDemo.personalSkills);
  const [promptTemplates, setPromptTemplates] = useState<PromptTemplate[]>(
    initialDemo.promptTemplates
  );
  const [promptHistory, setPromptHistory] = useState<PromptHistoryItem[]>(initialDemo.promptHistory);
  const [geminiApiKey, setGeminiApiKeyState] = useState<string>(
    () => localStorage.getItem(GEMINI_KEY_STORAGE) || ''
  );

  const isDemoMode = !isFirebaseConfigured || !user;
  const isOwner = isDemoMode ? true : isOwnerEmail(user?.email);

  const setGeminiApiKey = useCallback((key: string) => {
    setGeminiApiKeyState(key);
    if (key.trim()) {
      localStorage.setItem(GEMINI_KEY_STORAGE, key.trim());
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  }, []);

  // Persist demo state to localStorage when in Demo Mode
  useEffect(() => {
    if (!isDemoMode) return;
    try {
      const payload: PersistedDemoState = {
        calendars,
        events,
        memos,
        garminDays,
        checkins,
        healthSettings,
        aiSkills,
        personalSkills,
        promptTemplates,
        promptHistory,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [
    isDemoMode,
    calendars,
    events,
    memos,
    garminDays,
    checkins,
    healthSettings,
    aiSkills,
    personalSkills,
    promptTemplates,
    promptHistory,
  ]);

  // Auto-load public/local-skills-export.json once if demo skills haven't been synced yet
  useEffect(() => {
    if (!isDemoMode) return;
    let cancelled = false;
    fetch('/local-skills-export.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { skills?: AiSkill[] } | null) => {
        if (cancelled || !data?.skills?.length) return;
        setAiSkills((prev) => {
          const existingIds = new Set(prev.map((s) => s.id));
          const merged = [...prev];
          for (const s of data.skills!) {
            if (!existingIds.has(s.id)) merged.push(s);
          }
          return merged;
        });
      })
      .catch(() => {
        // optional file
      });
    return () => {
      cancelled = true;
    };
  }, [isDemoMode]);

  // Firebase Auth listener
  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
          email: fbUser.email || '',
          photoURL: fbUser.photoURL || undefined,
        });
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Live Firestore subscriptions when signed into Firebase
  useEffect(() => {
    if (!db || !user || !isFirebaseConfigured) return;
    const unsubs: Array<() => void> = [];

    // 1. Shared calendars
    const calQuery = query(
      collection(db, 'calendars'),
      where('memberIds', 'array-contains', user.uid)
    );
    unsubs.push(
      onSnapshot(
        calQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<SharedCalendar, 'id'>) }))
            .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
          setCalendars(list);
          setVisibleCalendarIds((prev) => {
            if (prev.length === 0) return list.map((c) => c.id);
            const valid = prev.filter((id) => list.some((c) => c.id === id));
            return valid.length ? valid : list.map((c) => c.id);
          });
        },
        (err) => setSyncError(`日曆同步錯誤：${err.message}`)
      )
    );

    // 2. Owner-only private collections
    if (isOwnerEmail(user.email)) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'garmin_daily'), orderBy('date', 'asc')),
          (snap) => {
            setGarminDays(snap.docs.map((d) => ({ ...(d.data() as Omit<GarminDaily, 'date'>), date: d.id })));
          },
          (err) => setSyncError(`Garmin 數據同步錯誤：${err.message}`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'user_checkins'), orderBy('date', 'asc')),
          (snap) => {
            setCheckins(snap.docs.map((d) => ({ ...(d.data() as Omit<UserCheckin, 'date'>), date: d.id })));
          },
          (err) => setSyncError(`打卡同步錯誤：${err.message}`)
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'user_settings', 'profile'),
          (snap) => {
            if (snap.exists()) {
              setHealthSettings({ ...DEFAULT_USER_SETTINGS, ...(snap.data() as Partial<UserSettings>) });
            }
          },
          (err) => setSyncError(`健康設定同步錯誤：${err.message}`)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'skills'),
          (snap) => {
            setAiSkills(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<AiSkill, 'id'>) }))
                .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name))
            );
          },
          (err) => setSyncError(`Skills 同步錯誤：${err.message}`)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'personal_skills'),
          (snap) => {
            setPersonalSkills(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<PersonalSkill, 'id'>) }))
                .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
            );
          },
          (err) => setSyncError(`個人技能同步錯誤：${err.message}`)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'prompt_templates'),
          (snap) => {
            setPromptTemplates(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<PromptTemplate, 'id'>) }))
                .sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0))
            );
          },
          (err) => setSyncError(`指令模板同步錯誤：${err.message}`)
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user]);

  // Subscribe to events & memos for each joined calendar in Live Mode
  useEffect(() => {
    if (!db || !user || !isFirebaseConfigured || calendars.length === 0) return;
    const unsubs: Array<() => void> = [];
    const eventsByCal = new Map<string, CalendarEvent[]>();
    const memosByCal = new Map<string, CalendarMemo[]>();

    const flushEvents = () => {
      const merged: CalendarEvent[] = [];
      eventsByCal.forEach((arr) => merged.push(...arr));
      merged.sort((a, b) => a.startAt.localeCompare(b.startAt));
      setEvents(merged);
    };

    const flushMemos = () => {
      const merged: CalendarMemo[] = [];
      memosByCal.forEach((arr) => merged.push(...arr));
      merged.sort((a, b) => Number(a.checked) - Number(b.checked) || b.createdAt - a.createdAt);
      setMemos(merged);
    };

    for (const cal of calendars) {
      unsubs.push(
        onSnapshot(collection(db, 'calendars', cal.id, 'events'), (snap) => {
          eventsByCal.set(
            cal.id,
            snap.docs.map((d) => ({
              id: d.id,
              calendarId: cal.id,
              ...(d.data() as Omit<CalendarEvent, 'id' | 'calendarId'>),
            }))
          );
          flushEvents();
        })
      );

      unsubs.push(
        onSnapshot(collection(db, 'calendars', cal.id, 'memos'), (snap) => {
          memosByCal.set(
            cal.id,
            snap.docs.map((d) => ({
              id: d.id,
              calendarId: cal.id,
              ...(d.data() as Omit<CalendarMemo, 'id' | 'calendarId'>),
            }))
          );
          flushMemos();
        })
      );
    }

    return () => unsubs.forEach((fn) => fn());
  }, [calendars, user]);

  // Unified calendar checkbox toggle (always keep at least 1 visible)
  const toggleCalendarVisibility = useCallback((calId: string) => {
    setVisibleCalendarIds((prev) => {
      if (prev.includes(calId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== calId);
      }
      return [...prev, calId];
    });
  }, []);

  // ── CRUD Operations ──────────────────────────────────────────
  const saveEvent = useCallback(
    async (payload: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'createdByName'> & { id?: string }) => {
      const now = Date.now();
      const id = payload.id || `ev-${now}`;
      const record: CalendarEvent = {
        ...payload,
        id,
        createdBy: user?.uid || 'demo-owner',
        createdByName: user?.displayName || 'Ming',
        createdAt: now,
        updatedAt: now,
      };
      if (!isDemoMode && db) {
        await setDoc(doc(db, 'calendars', record.calendarId, 'events', id), record, { merge: true });
      } else {
        setEvents((prev) => {
          const exists = prev.some((e) => e.id === id);
          const next = exists ? prev.map((e) => (e.id === id ? record : e)) : [...prev, record];
          return next.sort((a, b) => a.startAt.localeCompare(b.startAt));
        });
      }
    },
    [isDemoMode, user]
  );

  const deleteEvent = useCallback(
    async (event: CalendarEvent) => {
      if (!isDemoMode && db) {
        await deleteDoc(doc(db, 'calendars', event.calendarId, 'events', event.id));
      } else {
        setEvents((prev) => prev.filter((e) => e.id !== event.id));
      }
    },
    [isDemoMode]
  );

  const saveMemo = useCallback(
    async (title: string, calendarId: string, notes = '') => {
      const now = Date.now();
      const id = `memo-${now}`;
      const record: CalendarMemo = {
        id,
        calendarId,
        title,
        notes,
        checked: false,
        createdBy: user?.uid || 'demo-owner',
        createdByName: user?.displayName || 'Ming',
        createdAt: now,
      };
      if (!isDemoMode && db) {
        await setDoc(doc(db, 'calendars', calendarId, 'memos', id), record);
      } else {
        setMemos((prev) => [record, ...prev]);
      }
    },
    [isDemoMode, user]
  );

  const toggleMemo = useCallback(
    async (memo: CalendarMemo) => {
      const nextChecked = !memo.checked;
      if (!isDemoMode && db) {
        await setDoc(
          doc(db, 'calendars', memo.calendarId, 'memos', memo.id),
          { checked: nextChecked },
          { merge: true }
        );
      } else {
        setMemos((prev) =>
          prev.map((m) => (m.id === memo.id ? { ...m, checked: nextChecked } : m))
        );
      }
    },
    [isDemoMode]
  );

  const deleteMemo = useCallback(
    async (memo: CalendarMemo) => {
      if (!isDemoMode && db) {
        await deleteDoc(doc(db, 'calendars', memo.calendarId, 'memos', memo.id));
      } else {
        setMemos((prev) => prev.filter((m) => m.id !== memo.id));
      }
    },
    [isDemoMode]
  );

  const saveCheckin = useCallback(
    async (checkin: UserCheckin) => {
      const record: UserCheckin = { ...checkin, updated_at: new Date().toISOString() };
      if (!isDemoMode && db) {
        await setDoc(doc(db, 'user_checkins', record.date), record, { merge: true });
      } else {
        setCheckins((prev) => {
          const rest = prev.filter((c) => c.date !== record.date);
          return [...rest, record].sort((a, b) => a.date.localeCompare(b.date));
        });
      }
    },
    [isDemoMode]
  );

  const saveHealthSettings = useCallback(
    async (next: UserSettings) => {
      const record: UserSettings = { ...next, updated_at: new Date().toISOString() };
      if (!isDemoMode && db) {
        await setDoc(doc(db, 'user_settings', 'profile'), record, { merge: true });
      } else {
        setHealthSettings(record);
      }
    },
    [isDemoMode]
  );

  const resetHealthDemo = useCallback(() => {
    const fresh = generateDemoDataset();
    setGarminDays(fresh.garmin);
    setCheckins(fresh.checkins);
    setHealthSettings(fresh.settings);
  }, []);

  const saveAiSkill = useCallback(
    async (skill: Omit<AiSkill, 'id' | 'updatedAt'> & { id?: string }) => {
      const id = skill.id || `skill-${Date.now()}`;
      const record: AiSkill = { ...skill, id, updatedAt: Date.now() };
      if (!isDemoMode && db) {
        await setDoc(doc(db, 'skills', id), record, { merge: true });
      } else {
        setAiSkills((prev) => {
          const exists = prev.some((s) => s.id === id);
          return exists ? prev.map((s) => (s.id === id ? record : s)) : [record, ...prev];
        });
      }
    },
    [isDemoMode]
  );

  const deleteAiSkill = useCallback(
    async (id: string) => {
      if (!isDemoMode && db) {
        await deleteDoc(doc(db, 'skills', id));
      } else {
        setAiSkills((prev) => prev.filter((s) => s.id !== id));
      }
    },
    [isDemoMode]
  );

  const importLocalSkills = useCallback(
    async (incoming: AiSkill[]) => {
      if (!isDemoMode && db) {
        await Promise.all(
          incoming.map((s) => setDoc(doc(db!, 'skills', s.id), s, { merge: true }))
        );
      } else {
        setAiSkills((prev) => {
          const byId = new Map(prev.map((s) => [s.id, s]));
          for (const s of incoming) byId.set(s.id, { ...byId.get(s.id), ...s });
          return Array.from(byId.values());
        });
      }
    },
    [isDemoMode]
  );

  const savePersonalSkill = useCallback(
    async (item: Omit<PersonalSkill, 'id' | 'updatedAt'> & { id?: string }) => {
      const id = item.id || `ps-${Date.now()}`;
      const record: PersonalSkill = { ...item, id, updatedAt: Date.now() };
      if (!isDemoMode && db) {
        await setDoc(doc(db, 'personal_skills', id), record, { merge: true });
      } else {
        setPersonalSkills((prev) => {
          const exists = prev.some((p) => p.id === id);
          return exists ? prev.map((p) => (p.id === id ? record : p)) : [record, ...prev];
        });
      }
    },
    [isDemoMode]
  );

  const deletePersonalSkill = useCallback(
    async (id: string) => {
      if (!isDemoMode && db) {
        await deleteDoc(doc(db, 'personal_skills', id));
      } else {
        setPersonalSkills((prev) => prev.filter((p) => p.id !== id));
      }
    },
    [isDemoMode]
  );

  const savePromptTemplate = useCallback(
    async (tpl: Omit<PromptTemplate, 'id' | 'updatedAt'> & { id?: string }) => {
      const id = tpl.id || `tpl-${Date.now()}`;
      const record: PromptTemplate = { ...tpl, id, updatedAt: Date.now() };
      if (!isDemoMode && db) {
        await setDoc(doc(db, 'prompt_templates', id), record, { merge: true });
      } else {
        setPromptTemplates((prev) => {
          const exists = prev.some((t) => t.id === id);
          return exists ? prev.map((t) => (t.id === id ? record : t)) : [record, ...prev];
        });
      }
    },
    [isDemoMode]
  );

  const deletePromptTemplate = useCallback(
    async (id: string) => {
      if (!isDemoMode && db) {
        await deleteDoc(doc(db, 'prompt_templates', id));
      } else {
        setPromptTemplates((prev) => prev.filter((t) => t.id !== id));
      }
    },
    [isDemoMode]
  );

  const recordPromptCopy = useCallback(
    async (item: Omit<PromptHistoryItem, 'id' | 'createdAt'>, templateId?: string) => {
      const now = Date.now();
      const historyItem: PromptHistoryItem = { ...item, id: `hist-${now}`, createdAt: now };
      setPromptHistory((prev) => [historyItem, ...prev].slice(0, 20));
      if (templateId) {
        const target = promptTemplates.find((t) => t.id === templateId);
        if (target) {
          await savePromptTemplate({ ...target, usageCount: (target.usageCount || 0) + 1 });
        }
      }
    },
    [promptTemplates, savePromptTemplate]
  );

  const latestGarmin = garminDays.length ? garminDays[garminDays.length - 1] : null;
  const latestCheckin = checkins.length ? checkins[checkins.length - 1] : null;

  return {
    user,
    authReady,
    isDemoMode,
    isOwner,
    isFirebaseConfigured,
    syncError,
    setSyncError,
    signInWithGoogle,
    signOutGoogle,
    calendars,
    visibleCalendarIds,
    toggleCalendarVisibility,
    events,
    memos,
    garminDays,
    checkins,
    healthSettings,
    latestGarmin,
    latestCheckin,
    aiSkills,
    personalSkills,
    promptTemplates,
    promptHistory,
    geminiApiKey,
    setGeminiApiKey,
    saveEvent,
    deleteEvent,
    saveMemo,
    toggleMemo,
    deleteMemo,
    saveCheckin,
    saveHealthSettings,
    resetHealthDemo,
    saveAiSkill,
    deleteAiSkill,
    importLocalSkills,
    savePersonalSkill,
    deletePersonalSkill,
    savePromptTemplate,
    deletePromptTemplate,
    recordPromptCopy,
  };
}
