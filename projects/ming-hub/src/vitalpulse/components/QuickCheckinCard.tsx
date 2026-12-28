import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ClipboardCheck, Minus, Plus } from 'lucide-react';
import type { DietStatus, UserCheckin } from '../types/health';
import { addDays } from '../lib/analytics';
import { getTaipeiTodayDate } from '../lib/demoData';

interface QuickCheckinCardProps {
  checkins: UserCheckin[];
  lifestyleTags: string[];
  latestWeightKg: number | null;
  onSaveCheckin: (checkin: UserCheckin) => Promise<void>;
}

const DIET_OPTIONS: { value: DietStatus; label: string; activeClass: string }[] = [
  {
    value: '飲食達標',
    label: '飲食達標',
    activeClass: 'bg-emerald-400/15 border-emerald-400/50 text-emerald-300',
  },
  {
    value: '普通',
    label: '普通',
    activeClass: 'bg-amber-400/15 border-amber-400/50 text-amber-300',
  },
  {
    value: '外食爆卡',
    label: '外食爆卡',
    activeClass: 'bg-red-400/15 border-red-400/50 text-red-300',
  },
];

export function QuickCheckinCard({
  checkins,
  lifestyleTags,
  latestWeightKg,
  onSaveCheckin,
}: QuickCheckinCardProps) {
  const todayStr = getTaipeiTodayDate();
  const yesterdayStr = addDays(todayStr, -1);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const existing = checkins.find((c) => c.date === selectedDate);

  const [expanded, setExpanded] = useState<boolean>(!checkins.some((c) => c.date === todayStr));
  const [weightInput, setWeightInput] = useState<string>('');
  const [waistInput, setWaistInput] = useState<string>('');
  const [dietStatus, setDietStatus] = useState<DietStatus | undefined>('飲食達標');
  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const found = checkins.find((c) => c.date === selectedDate);
    if (found) {
      setWeightInput(found.weight_kg !== undefined ? String(found.weight_kg) : '');
      setWaistInput(found.waist_cm !== undefined ? String(found.waist_cm) : '');
      setDietStatus(found.diet_status ?? '飲食達標');
      setTags(found.tags ?? []);
      setNotes(found.notes ?? '');
    } else {
      setWeightInput(latestWeightKg !== null ? String(latestWeightKg) : '');
      setWaistInput('');
      setDietStatus('飲食達標');
      setTags([]);
      setNotes('');
    }
    setSavedFlag(false);
    setErrorMsg(null);
  }, [selectedDate, checkins, latestWeightKg]);

  const adjustWeight = (delta: number) => {
    const base = Number.parseFloat(weightInput);
    const startVal = Number.isFinite(base) ? base : latestWeightKg ?? 70;
    const next = Math.max(30, Math.min(250, Math.round((startVal + delta) * 10) / 10));
    setWeightInput(next.toFixed(1));
  };

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    setSavedFlag(false);
    try {
      const parsedWeight = weightInput.trim() ? Number.parseFloat(weightInput) : undefined;
      const parsedWaist = waistInput.trim() ? Number.parseFloat(waistInput) : undefined;
      if (parsedWeight !== undefined && (!Number.isFinite(parsedWeight) || parsedWeight < 25 || parsedWeight > 250)) {
        throw new Error('體重數值需介於 25 ~ 250 kg 之間');
      }
      if (parsedWaist !== undefined && (!Number.isFinite(parsedWaist) || parsedWaist < 40 || parsedWaist > 180)) {
        throw new Error('腰圍數值需介於 40 ~ 180 cm 之間');
      }

      await onSaveCheckin({
        date: selectedDate,
        weight_kg: parsedWeight,
        waist_cm: parsedWaist,
        diet_status: dietStatus,
        tags,
        notes: notes.trim() || undefined,
      });
      setSavedFlag(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '儲存打卡失敗，請稍後再試');
    } finally {
      setSaving(false);
    }
  };

  const allTagChoices = Array.from(new Set([...lifestyleTags, ...tags]));

  return (
    <section className="bg-[#161B22] border border-[#2A3240] rounded-2xl overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 border-b border-[#2A3240]/80">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
        >
          <div className="w-8 h-8 rounded-lg bg-teal-400/15 border border-teal-400/35 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-4 h-4 text-teal-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-semibold text-[#EDF2F7]">
                5 秒每日快速打卡
              </h2>
              {existing ? (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-400/15 text-emerald-300 border border-emerald-400/35">
                  {selectedDate === todayStr ? '今日已打卡' : '昨日已打卡'}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-400/15 text-amber-300 border border-amber-400/35">
                  待打卡
                </span>
              )}
            </div>
            {!expanded && existing && (
              <p className="text-xs text-[#94A3B8] truncate mt-0.5 font-mono tabular-nums">
                {existing.weight_kg ? `${existing.weight_kg} kg` : '未記體重'} ·{' '}
                {existing.diet_status ?? '未選飲食'} ·{' '}
                {existing.tags.length > 0 ? existing.tags.join('、') : '無生活標籤'}
              </p>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-label={expanded ? '收合快速打卡卡' : '展開快速打卡卡'}
          className="min-h-[38px] min-w-[38px] rounded-xl bg-[#1E2530] hover:bg-[#27303E] border border-[#2A3240] flex items-center justify-center text-[#94A3B8] shrink-0"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Date Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#94A3B8]">打卡日期</span>
            <div className="inline-flex rounded-xl bg-[#1E2530] p-1 border border-[#2A3240]">
              {[
                { label: `今日 (${todayStr.slice(5)})`, value: todayStr },
                { label: `昨日 (${yesterdayStr.slice(5)})`, value: yesterdayStr },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedDate(opt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    selectedDate === opt.value
                      ? 'bg-teal-400/20 text-teal-200 border border-teal-400/40'
                      : 'text-[#94A3B8] hover:text-[#EDF2F7] border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Weight & Waist */}
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-3">
            <div className="space-y-1.5 min-w-0">
              <label htmlFor="checkin-weight" className="block text-xs font-medium text-[#94A3B8]">
                晨起體重 (kg)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustWeight(-0.1)}
                  aria-label="減少 0.1 公斤"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1E2530] hover:bg-[#27303E] border border-[#2A3240] flex items-center justify-center text-[#EDF2F7] active:scale-[0.97]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  id="checkin-weight"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  placeholder="例如 72.8"
                  className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] focus:border-teal-400 focus:outline-none text-center font-mono tabular-nums text-base font-semibold text-[#EDF2F7]"
                />
                <button
                  type="button"
                  onClick={() => adjustWeight(0.1)}
                  aria-label="增加 0.1 公斤"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1E2530] hover:bg-[#27303E] border border-[#2A3240] flex items-center justify-center text-[#EDF2F7] active:scale-[0.97]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <label htmlFor="checkin-waist" className="block text-xs font-medium text-[#94A3B8]">
                腰圍 (cm，選填)
              </label>
              <input
                id="checkin-waist"
                type="number"
                inputMode="decimal"
                step="0.5"
                value={waistInput}
                onChange={(e) => setWaistInput(e.target.value)}
                placeholder="例如 84.5"
                className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] focus:border-teal-400 focus:outline-none font-mono tabular-nums text-sm text-[#EDF2F7]"
              />
            </div>
          </div>

          {/* Diet Status Segmented Control */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#94A3B8]">飲食燈號</span>
            <div className="grid grid-cols-3 gap-2">
              {DIET_OPTIONS.map((opt) => {
                const active = dietStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDietStatus(opt.value)}
                    className={`min-h-[44px] px-2 rounded-xl border text-xs sm:text-sm font-medium transition active:scale-[0.98] ${
                      active
                        ? opt.activeClass
                        : 'bg-[#1E2530] border-[#2A3240] text-[#94A3B8] hover:text-[#EDF2F7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lifestyle Tags Multi-select */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#94A3B8]">
              生活行為標籤（睡眠殺手歸因用）
            </span>
            <div className="flex flex-wrap gap-2">
              {allTagChoices.map((tag) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition active:scale-[0.98] ${
                      selected
                        ? 'bg-teal-400/15 border-teal-400/50 text-teal-200'
                        : 'bg-[#1E2530] border-[#2A3240] text-[#94A3B8] hover:text-[#EDF2F7]'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-teal-300" />}
                    <span>{tag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Note & Submit */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="備註（選填，例如：晚上聚餐或睡前閱讀，不會匯出至 AI 週報）"
              className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[#1E2530] border border-[#2A3240] focus:border-teal-400 focus:outline-none text-xs sm:text-sm text-[#EDF2F7] placeholder:text-[#64748B]"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="min-h-[44px] px-5 rounded-xl bg-teal-400/20 hover:bg-teal-400/30 border border-teal-400/50 text-teal-200 font-semibold text-sm flex items-center justify-center gap-2 shrink-0 transition active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? (
                '儲存中...'
              ) : savedFlag ? (
                <>
                  <Check className="w-4 h-4 text-emerald-300" />
                  已即時儲存
                </>
              ) : (
                '儲存打卡'
              )}
            </button>
          </div>

          {errorMsg && (
            <p className="text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
