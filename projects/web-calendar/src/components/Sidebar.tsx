import { useState, type FormEvent } from 'react';
import { differenceInCalendarDays, format, isToday, isTomorrow, startOfDay } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  Pencil,
  Plus,
  Settings,
  Tag,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  PRESET_COLORS,
  type CalendarLabel,
  type EventInstance,
  type SharedCalendar,
  type UserProfile,
} from '../types/calendar';
import { isFirebaseConfigured } from '../lib/firebase';

interface SidebarProps {
  user: UserProfile;
  calendars: SharedCalendar[];
  activeCalendar: SharedCalendar | null;
  visibleCalendarIds: Set<string>;
  labels: CalendarLabel[];
  allLabels: CalendarLabel[];
  hiddenLabelIds: Set<string>;
  upcomingInstances: EventInstance[];
  desktopCollapsed: boolean;
  mobileOpen: boolean;
  onToggleDesktopCollapse: () => void;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
  onSelectCalendar: (calendarId: string) => void;
  onToggleCalendarVisible: (calendarId: string) => void;
  onCreateCalendar: (name: string, color: string) => Promise<void>;
  onUpdateCalendar: (calendarId: string, name: string, color: string) => Promise<void>;
  onDeleteCalendar: (calendar: SharedCalendar) => Promise<void>;
  onJoinCalendar: (inviteCode: string) => Promise<void>;
  onCreateLabel: (name: string, color: string) => Promise<void>;
  onUpdateLabel: (labelId: string, name: string, color: string) => Promise<void>;
  onDeleteLabel: (labelId: string) => Promise<void>;
  onToggleLabel: (labelId: string) => void;
  onSelectUpcoming: (instance: EventInstance) => void;
  onLogout: () => Promise<void>;
}

export function Sidebar({
  user,
  calendars,
  activeCalendar,
  visibleCalendarIds,
  labels,
  allLabels,
  hiddenLabelIds,
  upcomingInstances,
  desktopCollapsed,
  mobileOpen,
  onToggleDesktopCollapse,
  onCloseMobile,
  onOpenSettings,
  onSelectCalendar,
  onToggleCalendarVisible,
  onCreateCalendar,
  onUpdateCalendar,
  onDeleteCalendar,
  onJoinCalendar,
  onCreateLabel,
  onUpdateLabel,
  onDeleteLabel,
  onToggleLabel,
  onSelectUpcoming,
  onLogout,
}: SidebarProps) {
  const [calSectionOpen, setCalSectionOpen] = useState(true);
  const [labelSectionOpen, setLabelSectionOpen] = useState(true);
  const [upcomingSectionOpen, setUpcomingSectionOpen] = useState(true);

  const [showNewCal, setShowNewCal] = useState(false);
  const [newCalName, setNewCalName] = useState('');
  const [newCalColor, setNewCalColor] = useState(PRESET_COLORS[0]);
  const [creatingCal, setCreatingCal] = useState(false);
  const [createCalError, setCreateCalError] = useState('');

  const [showJoinCal, setShowJoinCal] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [joinError, setJoinError] = useState('');

  const [showNewLabel, setShowNewLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(PRESET_COLORS[1]);

  const [editingCalId, setEditingCalId] = useState<string | null>(null);
  const [editCalName, setEditCalName] = useState('');
  const [editCalColor, setEditCalColor] = useState(PRESET_COLORS[0]);

  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [editLabelName, setEditLabelName] = useState('');
  const [editLabelColor, setEditLabelColor] = useState(PRESET_COLORS[0]);

  const handleCreateCalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCalName.trim() || creatingCal) return;
    setCreateCalError('');
    setCreatingCal(true);
    try {
      await onCreateCalendar(newCalName, newCalColor);
      setNewCalName('');
      setShowNewCal(false);
    } catch (err) {
      setCreateCalError(err instanceof Error ? err.message : '建立失敗，請稍後再試');
    } finally {
      setCreatingCal(false);
    }
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError('');
    try {
      await onJoinCalendar(inviteInput);
      setInviteInput('');
      setShowJoinCal(false);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : '加入失敗');
    }
  };

  const handleCreateLabelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    await onCreateLabel(newLabelName, newLabelColor);
    setNewLabelName('');
    setShowNewLabel(false);
  };

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-300 dark:border-slate-700 w-72 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 dark:text-slate-100 leading-tight">TreeCal</h1>
            <p className="text-[11px] text-slate-400">
              {isFirebaseConfigured ? 'Firebase 即時同步' : '本機展示模式'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleDesktopCollapse}
          title="收合左側欄"
          className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="關閉選單"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {/* Shared Calendars (collapsible) */}
        <section>
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <button
              type="button"
              onClick={() => setCalSectionOpen((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {calSectionOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <Users className="w-3.5 h-3.5" />
              <span>共享日曆</span>
            </button>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setCalSectionOpen(true);
                  setShowJoinCal((v) => !v);
                  setShowNewCal(false);
                }}
                title="輸入邀請碼加入"
                className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalSectionOpen(true);
                  setShowNewCal((v) => !v);
                  setShowJoinCal(false);
                }}
                title="建立新共享日曆"
                className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {calSectionOpen && (
            <>
              {showNewCal && (
                <form
                  onSubmit={handleCreateCalSubmit}
                  className="mb-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5"
                >
                  <input
                    type="text"
                    required
                    value={newCalName}
                    onChange={(e) => setNewCalName(e.target.value)}
                    placeholder="新日曆名稱（如：家庭）"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewCalColor(c)}
                        className={`w-5 h-5 rounded-full cursor-pointer transition ${
                          newCalColor === c ? 'ring-2 ring-offset-1 ring-slate-700 scale-110' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  {createCalError && (
                    <p className="text-[11px] text-rose-600">{createCalError}</p>
                  )}
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={creatingCal}
                      onClick={() => {
                        setCreateCalError('');
                        setShowNewCal(false);
                      }}
                      className="px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      disabled={creatingCal}
                      className="px-2.5 py-1 text-xs bg-emerald-500 text-white font-medium rounded-lg hover:bg-emerald-600 cursor-pointer disabled:opacity-50"
                    >
                      {creatingCal ? '建立中...' : '建立'}
                    </button>
                  </div>
                </form>
              )}

              {showJoinCal && (
                <form
                  onSubmit={handleJoinSubmit}
                  className="mb-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
                >
                  <input
                    type="text"
                    required
                    value={inviteInput}
                    onChange={(e) => setInviteInput(e.target.value)}
                    placeholder="輸入 6 碼邀請碼"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  {joinError && <p className="text-[11px] text-rose-600">{joinError}</p>}
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowJoinCal(false)}
                      className="px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs bg-emerald-500 text-white font-medium rounded-lg hover:bg-emerald-600 cursor-pointer"
                    >
                      加入
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-1">
                {calendars.map((cal) => {
                  const isActive = activeCalendar?.id === cal.id;
                  const isVisible = visibleCalendarIds.has(cal.id);
                  const isEditing = editingCalId === cal.id;
                  const canDelete = calendars.length > 1 && cal.createdBy === user.uid;

                  if (isEditing) {
                    return (
                      <form
                        key={cal.id}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!editCalName.trim()) return;
                          await onUpdateCalendar(cal.id, editCalName, editCalColor);
                          setEditingCalId(null);
                        }}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 space-y-2"
                      >
                        <input
                          type="text"
                          required
                          autoFocus
                          value={editCalName}
                          onChange={(e) => setEditCalName(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {PRESET_COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setEditCalColor(c)}
                              className={`w-4 h-4 rounded-full cursor-pointer transition ${
                                editCalColor === c ? 'ring-2 ring-offset-1 ring-slate-700 scale-110' : ''
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingCalId(null)}
                            className="px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                          >
                            取消
                          </button>
                          <button
                            type="submit"
                            className="px-2.5 py-1 text-[11px] bg-emerald-500 text-white font-medium rounded-lg hover:bg-emerald-600 cursor-pointer"
                          >
                            儲存
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={cal.id}
                      className={`group flex items-center justify-between gap-1 px-2 py-2 rounded-xl text-sm transition ${
                        isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      } ${!isVisible ? 'opacity-50' : ''}`}
                    >
                      <button
                        type="button"
                        title={isVisible ? '取消勾選（隱藏此日曆行程）' : '勾選（疊加顯示此日曆行程）'}
                        onClick={() => onToggleCalendarVisible(cal.id)}
                        className="w-4 h-4 rounded-md shrink-0 flex items-center justify-center text-white transition cursor-pointer"
                        style={{
                          backgroundColor: isVisible ? cal.color : 'transparent',
                          border: `2px solid ${cal.color}`,
                        }}
                      >
                        {isVisible && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCalendar(cal.id);
                          onCloseMobile();
                        }}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer pl-1"
                      >
                        <span className="truncate">{cal.name}</span>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <span className="text-[11px] text-slate-400 lg:group-hover:hidden">
                          {cal.members.length} 人
                        </span>
                        <div className="flex lg:hidden lg:group-hover:flex items-center gap-0.5">
                          <button
                            type="button"
                            title="編輯日曆名稱與顏色"
                            onClick={() => {
                              setEditingCalId(cal.id);
                              setEditCalName(cal.name);
                              setEditCalColor(cal.color);
                            }}
                            className="p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-white/80 dark:hover:bg-slate-700 transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              title="刪除共享日曆"
                              onClick={async () => {
                                if (!window.confirm(`確定要刪除共享日曆「${cal.name}」嗎？此操作無法復原。`)) return;
                                await onDeleteCalendar(cal);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-white/80 dark:hover:bg-slate-700 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Color Labels (collapsible) */}
        <section className="pt-3 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <button
              type="button"
              onClick={() => setLabelSectionOpen((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {labelSectionOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <Tag className="w-3.5 h-3.5" />
              <span>顏色分類標籤</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLabelSectionOpen(true);
                setShowNewLabel((v) => !v);
              }}
              title="新增顏色標籤"
              className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {labelSectionOpen && (
            <>
              {showNewLabel && (
                <form
                  onSubmit={handleCreateLabelSubmit}
                  className="mb-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5"
                >
                  <input
                    type="text"
                    required
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    placeholder="標籤名稱（如：旅遊）"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewLabelColor(c)}
                        className={`w-5 h-5 rounded-full cursor-pointer transition ${
                          newLabelColor === c ? 'ring-2 ring-offset-1 ring-slate-700 scale-110' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowNewLabel(false)}
                      className="px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs bg-emerald-500 text-white font-medium rounded-lg hover:bg-emerald-600 cursor-pointer"
                    >
                      新增
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-0.5">
                {labels.map((lbl) => {
                  const hidden = hiddenLabelIds.has(lbl.id);
                  const isEditing = editingLabelId === lbl.id;

                  if (isEditing) {
                    return (
                      <form
                        key={lbl.id}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!editLabelName.trim()) return;
                          await onUpdateLabel(lbl.id, editLabelName, editLabelColor);
                          setEditingLabelId(null);
                        }}
                        className="p-2.5 my-1 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 space-y-2"
                      >
                        <input
                          type="text"
                          required
                          autoFocus
                          value={editLabelName}
                          onChange={(e) => setEditLabelName(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {PRESET_COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setEditLabelColor(c)}
                              className={`w-4 h-4 rounded-full cursor-pointer transition ${
                                editLabelColor === c ? 'ring-2 ring-offset-1 ring-slate-700 scale-110' : ''
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingLabelId(null)}
                            className="px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                          >
                            取消
                          </button>
                          <button
                            type="submit"
                            className="px-2.5 py-1 text-[11px] bg-emerald-500 text-white font-medium rounded-lg hover:bg-emerald-600 cursor-pointer"
                          >
                            儲存
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={lbl.id}
                      className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-sm transition ${
                        hidden
                          ? 'opacity-45 hover:opacity-75'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleLabel(lbl.id)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-md shrink-0 flex items-center justify-center text-white"
                          style={{ backgroundColor: lbl.color }}
                        >
                          {!hidden && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        <span className="truncate text-slate-700 dark:text-slate-200">
                          {lbl.name}
                        </span>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          title="編輯標籤名稱與顏色"
                          onClick={() => {
                            setEditingLabelId(lbl.id);
                            setEditLabelName(lbl.name);
                            setEditLabelColor(lbl.color);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-white/80 dark:hover:bg-slate-700 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {labels.length > 1 && (
                          <button
                            type="button"
                            title="刪除分類標籤"
                            onClick={async () => {
                              if (!window.confirm(`確定要刪除分類標籤「${lbl.name}」嗎？`)) return;
                              await onDeleteLabel(lbl.id);
                            }}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-white/80 dark:hover:bg-slate-700 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Upcoming 7 Days (collapsible) */}
        <section className="pt-3 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <button
              type="button"
              onClick={() => setUpcomingSectionOpen((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {upcomingSectionOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <CalendarClock className="w-3.5 h-3.5" />
              <span>近 7 天行程</span>
            </button>
            <span className="text-[11px] text-slate-400">
              {upcomingInstances.length} 筆
            </span>
          </div>

          {upcomingSectionOpen && (
            <>
              {upcomingInstances.length === 0 ? (
                <p className="px-2 py-2.5 text-xs text-slate-400">
                  未來 7 天尚無安排行程
                </p>
              ) : (
                <div className="space-y-1.5">
                  {upcomingInstances.map((inst) => {
                    const lbl = allLabels.find((l) => l.id === inst.event.labelId);
                    const ownerCal = calendars.find((c) => c.id === inst.event.calendarId);
                    const startDay = startOfDay(inst.start);
                    const endDay = startOfDay(inst.end);
                    const totalDays = differenceInCalendarDays(endDay, startDay) + 1;

                    const startLabel = isToday(inst.start)
                      ? '今天'
                      : isTomorrow(inst.start)
                        ? '明天'
                        : format(inst.start, 'M/d (EEE)', { locale: zhTW });

                    const dateBadge =
                      totalDays > 1
                        ? `${startLabel} – ${format(inst.end, 'M/d')} (${totalDays}天)`
                        : startLabel;

                    const timeText = inst.event.allDay
                      ? '全天'
                      : format(inst.start, 'HH:mm');

                    return (
                      <button
                        key={inst.instanceId}
                        type="button"
                        onClick={() => {
                          onSelectUpcoming(inst);
                          onCloseMobile();
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-xl bg-white/80 dark:bg-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300/90 dark:border-slate-700 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: lbl?.color ?? '#10b981' }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {inst.event.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
                            <span
                              className={
                                isToday(inst.start)
                                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                  : ''
                              }
                            >
                              {dateBadge}
                            </span>
                            <span>·</span>
                            <span>{timeText}</span>
                            {visibleCalendarIds.size > 1 && ownerCal && (
                              <>
                                <span>·</span>
                                <span className="truncate text-[11px] opacity-80">
                                  {ownerCal.name}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* User + Settings footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 safe-bottom">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0">
            {user.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
              {user.displayName}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenSettings();
            }}
            title="設定與工具（邀請、人事總處同步、匯入匯出、深色模式）"
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            title="登出"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      {!desktopCollapsed && (
        <aside className="hidden lg:block shrink-0 h-full no-print">{content}</aside>
      )}

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
}
