import React, { useState } from 'react';
import {
  Activity,
  FileText,
  Flame,
  LayoutDashboard,
  Moon,
  RefreshCw,
} from 'lucide-react';
import { BurnoutMonitorTab } from '../vitalpulse/components/BurnoutMonitorTab';
import { DashboardTab } from '../vitalpulse/components/DashboardTab';
import { DigestSettingsTab } from '../vitalpulse/components/DigestSettingsTab';
import { FatLossTab } from '../vitalpulse/components/FatLossTab';
import { SleepLabTab } from '../vitalpulse/components/SleepLabTab';
import type {
  DataMode,
  GarminDaily,
  TabId,
  UserCheckin,
  UserSettings,
} from '../vitalpulse/types/health';

interface HealthViewProps {
  garminDays: GarminDaily[];
  checkins: UserCheckin[];
  settings: UserSettings;
  mode: DataMode;
  userEmail: string | null;
  onSaveCheckin: (checkin: UserCheckin) => Promise<void>;
  onUpdateSettings: (settings: UserSettings) => Promise<void>;
  onResetDemo: () => void;
  onOpenHubSettings: () => void;
}

const SUB_TABS: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: '總覽看板', icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
  { id: 'sleep', label: '睡眠實驗室', icon: <Moon className="h-3.5 w-3.5" /> },
  { id: 'burnout', label: '高壓過勞', icon: <Activity className="h-3.5 w-3.5" /> },
  { id: 'fatloss', label: '減脂代謝', icon: <Flame className="h-3.5 w-3.5" /> },
  { id: 'digest', label: '週報與設定', icon: <FileText className="h-3.5 w-3.5" /> },
];

function formatTaipeiSyncTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace('T', ' ');
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export const HealthView: React.FC<HealthViewProps> = ({
  garminDays,
  checkins,
  settings,
  mode,
  userEmail,
  onSaveCheckin,
  onUpdateSettings,
  onResetDemo,
  onOpenHubSettings,
}) => {
  const [subTab, setSubTab] = useState<TabId>('dashboard');
  const latestSync = settings.last_sync_at ?? garminDays[garminDays.length - 1]?.synced_at;
  const latestSyncTw = formatTaipeiSyncTime(latestSync);
  const syncHasError = settings.last_sync_status === 'error';

  return (
    <div className="h-full overflow-y-auto bg-[#0E1116] text-[#EDF2F7]">
      {/* Sticky VitalPulse 5-Tab Sub-Navigation Bar */}
      <div className="sticky top-0 z-20 border-b border-[#2A3240] bg-[#0E1116] px-4 py-2.5 md:px-6">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {SUB_TABS.map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#2A3240] bg-[#161B22] text-[#94A3B8] hover:text-[#EDF2F7]'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
            <span
              className={`inline-flex items-center gap-1 ${
                syncHasError ? 'text-rose-400' : 'text-emerald-400'
              }`}
              title={settings.last_sync_summary || undefined}
            >
              <RefreshCw className="h-3 w-3" />
              {syncHasError ? '上次同步異常' : 'Garmin 自動同步（08:13 / 14:17 / 22:37）'}
            </span>
            {latestSyncTw && (
              <span className="font-mono text-[#CBD5E1]">
                · 台灣時間 {latestSyncTw}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Full VitalPulse Analytics Content */}
      <div className="mx-auto max-w-[1400px] p-4 md:p-6">
        {subTab === 'dashboard' && (
          <DashboardTab
            garmin={garminDays}
            checkins={checkins}
            settings={settings}
            onSaveCheckin={onSaveCheckin}
          />
        )}
        {subTab === 'sleep' && (
          <SleepLabTab garmin={garminDays} checkins={checkins} settings={settings} />
        )}
        {subTab === 'burnout' && (
          <BurnoutMonitorTab garmin={garminDays} settings={settings} />
        )}
        {subTab === 'fatloss' && (
          <FatLossTab garmin={garminDays} checkins={checkins} settings={settings} />
        )}
        {subTab === 'digest' && (
          <DigestSettingsTab
            garmin={garminDays}
            checkins={checkins}
            settings={settings}
            mode={mode}
            userEmail={userEmail}
            onUpdateSettings={onUpdateSettings}
            onResetDemo={onResetDemo}
            onSwitchToAuth={onOpenHubSettings}
          />
        )}
      </div>
    </div>
  );
};
