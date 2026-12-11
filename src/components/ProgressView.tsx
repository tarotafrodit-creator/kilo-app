import React, { useMemo, useState } from 'react';
import { BarChart3, Flame, HelpCircle, Plus } from 'lucide-react';
import {
  DailyLogEntry,
  Language,
  UnitSystem,
  UserProfile,
  WeightEntry,
} from '../types';
import { t } from '../i18n/translations';
import {
  calculateBMI,
  calculateNutritionGoals,
  computeStreak,
  estimateGoalTimeline,
  formatDateKey,
  formatWeight,
  getBMICategory,
} from '../utils/calculations';

interface ProgressViewProps {
  profile: UserProfile;
  entries: DailyLogEntry[];
  weightHistory: WeightEntry[];
  unitSystem: UnitSystem;
  language: Language;
  onOpenAddWeight: () => void;
}

type RangeFilter = '1m' | '3m' | '6m' | '1y';
type WeekOffset = 0 | 1 | 2 | 3;

export const ProgressView: React.FC<ProgressViewProps> = ({
  profile,
  entries,
  weightHistory,
  unitSystem,
  language,
  onOpenAddWeight,
}) => {
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>('1m');
  const [weekOffset, setWeekOffset] = useState<WeekOffset>(0);
  const [showBmiInfo, setShowBmiInfo] = useState(false);

  const tr = t(language);
  const isTr = language === 'tr';

  const { streakCount, weekDaysActive } = useMemo(() => computeStreak(entries), [entries]);
  const bmi = useMemo(
    () => calculateBMI(profile.currentWeightKg, profile.heightCm),
    [profile.currentWeightKg, profile.heightCm]
  );
  const bmiInfo = useMemo(() => getBMICategory(bmi, language), [bmi, language]);
  const goalTimeline = useMemo(() => {
    const goals = calculateNutritionGoals(profile);
    const actualDeficit = Math.max(0, goals.tdee - goals.calories);
    return estimateGoalTimeline(
      profile.currentWeightKg,
      profile.targetWeightKg,
      profile.weeklyPaceKg,
      language,
      profile.useSafeDeficitCap && actualDeficit > 0 ? actualDeficit : undefined
    );
  }, [profile, language]);

  // BMI bar marker percent (15 to 38 range mapped 0..100%)
  const bmiMarkerPct = Math.min(97, Math.max(3, ((bmi - 15) / (38 - 15)) * 100));

  const nutritionGoals = useMemo(() => calculateNutritionGoals(profile), [profile]);
  const dailyCalorieGoal = nutritionGoals.calories;

  // Filter weight history by timeframe
  const filteredWeights = useMemo(() => {
    const sorted = [...weightHistory].sort((a, b) => a.date.localeCompare(b.date));
    const days =
      rangeFilter === '1m' ? 30 : rangeFilter === '3m' ? 90 : rangeFilter === '6m' ? 180 : 365;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffKey = formatDateKey(cutoff);
    return sorted.filter((w) => w.date >= cutoffKey);
  }, [weightHistory, rangeFilter]);

  // Weekly Calorie Data for selected weekOffset (0 = This Week .. 3 = 3 weeks ago)
  const weeklyCalorieDays = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() + mondayOffset - weekOffset * 7);

    const labels = isTr
      ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      const key = formatDateKey(d);
      const dayMeals = entries.filter((e) => e.date === key && e.type === 'meal');
      const totalCal = dayMeals.reduce((sum, m) => sum + (m.type === 'meal' ? m.calories : 0), 0);
      const protein = dayMeals.reduce((sum, m) => sum + (m.type === 'meal' ? m.proteinG : 0), 0);
      const carbs = dayMeals.reduce((sum, m) => sum + (m.type === 'meal' ? m.carbsG : 0), 0);
      const fat = dayMeals.reduce((sum, m) => sum + (m.type === 'meal' ? m.fatG : 0), 0);
      days.push({ label: labels[i], dateKey: key, totalCal, protein, carbs, fat });
    }
    return days;
  }, [entries, weekOffset, isTr]);

  const weekHasCalories = weeklyCalorieDays.some((d) => d.totalCal > 0);
  const maxWeekCal = Math.max(2000, ...weeklyCalorieDays.map((d) => d.totalCal));
  const weekTotalCal = weeklyCalorieDays.reduce((s, d) => s + d.totalCal, 0);

  const dayLetters = isTr ? ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  // Weight SVG Chart geometry
  const renderWeightChart = () => {
    if (filteredWeights.length < 2) {
      return (
        <div className="pt-1">
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-3">
            {tr.goalProgressEmpty}
          </p>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 text-center">
            {tr.goalProgressMotivation}
          </div>
        </div>
      );
    }

    const vals = filteredWeights.map((w) => w.weightKg);
    const minVal = Math.min(...vals, profile.targetWeightKg) - 1;
    const maxVal = Math.max(...vals, profile.targetWeightKg) + 1;
    const span = Math.max(1, maxVal - minVal);
    const w = 320;
    const h = 110;
    const padX = 14;
    const padY = 14;

    const points = filteredWeights.map((pt, i) => {
      const x = padX + (i / (filteredWeights.length - 1)) * (w - padX * 2);
      const y = h - padY - ((pt.weightKg - minVal) / span) * (h - padY * 2);
      return { x, y, pt };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
    const targetY = h - padY - ((profile.targetWeightKg - minVal) / span) * (h - padY * 2);

    return (
      <div>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 overflow-visible">
          <line
            x1={padX}
            y1={targetY}
            x2={w - padX}
            y2={targetY}
            stroke="#10B981"
            strokeDasharray="4 4"
            strokeWidth="1.5"
            opacity="0.7"
          />
          <polyline
            fill="none"
            stroke="#171717"
            className="dark:stroke-white"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
          {points.map((p) => (
            <circle
              key={p.pt.id}
              cx={p.x}
              cy={p.y}
              r="4"
              className="fill-neutral-900 dark:fill-white stroke-white dark:stroke-neutral-900"
              strokeWidth="2"
            />
          ))}
        </svg>
        <div className="flex justify-between text-xs text-neutral-400 mt-1">
          <span>{filteredWeights[0].date}</span>
          <span className="text-emerald-600 font-semibold">
            {tr.target}: {formatWeight(profile.targetWeightKg, unitSystem)}
          </span>
          <span>{filteredWeights[filteredWeights.length - 1].date}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="px-4 pt-5 pb-28 space-y-5">
      <h1 className="text-[1.9rem] font-extrabold tracking-tight">{tr.progressTitle}</h1>

      {/* Top Two Cards: Weight & Streak (Screenshot 6) */}
      <div className="grid grid-cols-2 gap-3">
        {/* Weight Card */}
        <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="text-sm font-medium text-neutral-500">{tr.yourWeight}</div>
            <div className="text-[1.85rem] font-extrabold tracking-tight mt-0.5">
              {formatWeight(profile.currentWeightKg, unitSystem)}
            </div>
            <div className="text-sm text-neutral-500 mt-0.5 pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                {tr.target} {formatWeight(profile.targetWeightKg, unitSystem)}
              </div>
              {goalTimeline.weeks > 0 && (
                <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                  📅 {goalTimeline.weeks} {isTr ? 'hf' : 'wks'} · {goalTimeline.targetDateLabel}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAddWeight}
            className="mt-3 w-full py-2 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/70 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition flex items-center justify-center gap-2 text-sm font-bold"
          >
            <span className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </span>
            <span>{tr.addWeight}</span>
          </button>
        </div>

        {/* Streak Card */}
        <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <Flame className="w-6 h-6 text-amber-500 fill-amber-500" />
              <span className="text-[1.85rem] font-extrabold text-amber-500 leading-none">
                {streakCount}
              </span>
            </div>
            <div className="text-sm font-bold text-amber-500 mt-1">{tr.dayStreak}</div>
          </div>

          <div className="grid grid-cols-7 gap-1 mt-4">
            {dayLetters.map((letter, idx) => {
              const active = weekDaysActive[idx];
              return (
                <div
                  key={idx}
                  className={`w-full max-w-[26px] aspect-square rounded-full flex items-center justify-center text-[11px] font-bold ${
                    active
                      ? 'bg-amber-500 text-white'
                      : idx === ((new Date().getDay() + 6) % 7)
                        ? 'border-2 border-amber-400 text-amber-600 dark:text-amber-400'
                        : 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-500'
                  }`}
                >
                  {letter}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Time Range Segmented Tabs */}
      <div className="grid grid-cols-4 bg-neutral-100 dark:bg-neutral-900 p-1 rounded-2xl border border-neutral-200/60 dark:border-neutral-800">
        {(
          [
            { id: '1m', label: isTr ? '1 Ay' : '1 Mo' },
            { id: '3m', label: isTr ? '3 Ay' : '3 Mo' },
            { id: '6m', label: tr.months6 },
            { id: '1y', label: tr.year1 },
          ] as { id: RangeFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRangeFilter(tab.id)}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              rangeFilter === tab.id
                ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm'
                : 'text-neutral-500 hover:text-neutral-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Goal Progress Card (Screenshots 1 & 6) */}
      <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <h2 className="text-lg font-extrabold tracking-tight mb-2">{tr.goalProgress}</h2>
        {renderWeightChart()}
      </div>

      {/* Weekly Tabs */}
      <div className="grid grid-cols-4 bg-neutral-100 dark:bg-neutral-900 p-1 rounded-2xl border border-neutral-200/60 dark:border-neutral-800">
        {(
          [
            { id: 0, label: tr.thisWeek },
            { id: 1, label: tr.lastWeek },
            { id: 2, label: tr.twoWeeksAgo },
            { id: 3, label: tr.threeWeeksAgo },
          ] as { id: WeekOffset; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setWeekOffset(tab.id)}
            className={`py-2 px-1 rounded-xl text-xs font-bold truncate transition ${
              weekOffset === tab.id
                ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm'
                : 'text-neutral-500 hover:text-neutral-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Total Calories Card (Screenshot 1) */}
      <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-extrabold tracking-tight">{tr.totalCalories}</h2>
          {weekHasCalories && (
            <span className="text-xs font-bold text-neutral-500">
              {weekTotalCal.toLocaleString(isTr ? 'tr-TR' : 'en-US')} kcal
            </span>
          )}
        </div>

        {!weekHasCalories ? (
          <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-100 dark:border-neutral-800 py-8 px-4 flex flex-col items-center text-center">
            <div className="w-11 h-11 rounded-xl border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-neutral-400 mb-2.5">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="text-sm font-bold">{tr.noDataYet}</div>
            <div className="text-xs text-neutral-400 mt-1 max-w-[240px]">{tr.noDataSub}</div>
          </div>
        ) : (
          <div className="pt-2">
            <div className="grid grid-cols-7 gap-2 items-end h-32">
              {weeklyCalorieDays.map((d) => {
                const heightPct = Math.max(6, Math.round((d.totalCal / maxWeekCal) * 100));
                const isOverGoal = d.totalCal > dailyCalorieGoal;
                return (
                  <div key={d.dateKey} className="flex flex-col items-center h-full justify-end">
                    <span
                      className={`text-[11px] font-semibold mb-1 ${
                        isOverGoal ? 'text-rose-500 font-bold' : 'text-neutral-400'
                      }`}
                    >
                      {d.totalCal > 0 ? d.totalCal : ''}
                    </span>
                    <div className="w-full max-w-[26px] h-24 bg-neutral-100 dark:bg-neutral-800 rounded-lg flex items-end overflow-hidden">
                      {isOverGoal ? (
                        <div
                          className="w-full rounded-lg overflow-hidden flex flex-col transition-all duration-300"
                          style={{ height: `${heightPct}%` }}
                        >
                          <div
                            className="w-full bg-rose-500 shrink-0"
                            style={{
                              height: `${Math.max(8, Math.round(((d.totalCal - dailyCalorieGoal) / d.totalCal) * 100))}%`,
                            }}
                          />
                          <div className="w-full bg-neutral-900 dark:bg-emerald-400 flex-1" />
                        </div>
                      ) : (
                        <div
                          className="w-full bg-neutral-900 dark:bg-emerald-400 rounded-lg transition-all duration-300"
                          style={{ height: `${d.totalCal > 0 ? heightPct : 0}%` }}
                        />
                      )}
                    </div>
                    <span className="text-xs font-semibold text-neutral-500 mt-1.5">
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* BMI Card (Screenshot 1) */}
      <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-extrabold tracking-tight">{tr.yourBmi}</h2>
          <button
            type="button"
            onClick={() => setShowBmiInfo((v) => !v)}
            className="text-neutral-400 hover:text-neutral-600 transition"
            aria-label="BMI Info"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <span className="text-[36px] leading-none font-extrabold tracking-tight">{bmi}</span>
          <span className={`px-3 py-1 rounded-lg text-xs font-bold ${bmiInfo.badgeBgClass}`}>
            {bmiInfo.label}
          </span>
        </div>

        {/* Gradient Bar & Needle */}
        <div className="relative py-2">
          <div
            className="h-2.5 w-full rounded-full"
            style={{
              background:
                'linear-gradient(90deg, #3B82F6 0%, #22C55E 32%, #EAB308 62%, #EF4444 100%)',
            }}
          />
          <div
            className="absolute top-0.5 w-0.5 h-5 bg-neutral-900 dark:bg-white rounded-full -translate-x-1/2"
            style={{ left: `${bmiMarkerPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-y-1 text-xs text-neutral-500 mt-2">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500" /> {tr.underweight}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> {tr.healthy}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> {tr.overweight}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> {tr.obese}
          </span>
        </div>

        {showBmiInfo && (
          <div className="mt-3 p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {isTr
              ? 'Vücut Kitle İndeksi (BMI) = Kilo (kg) / Boy (m)². Dünya Sağlık Örgütü’ne göre 18.5 - 24.9 arası normal aralıktır.'
              : 'Body Mass Index (BMI) = Weight (kg) / Height (m)². According to WHO, 18.5 – 24.9 is considered normal.'}
          </div>
        )}

        {/* BMR & TDEE */}
        <div className="grid grid-cols-2 gap-2.5 mt-4 pt-4 border-t border-neutral-100 dark:border-neutral-800">
          <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/70 p-3">
            <div className="text-[11px] font-bold text-neutral-500">BMR</div>
            <div className="text-lg font-extrabold text-neutral-900 dark:text-white mt-0.5">
              {nutritionGoals.bmr} <span className="text-xs font-semibold text-neutral-400">kcal</span>
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              {isTr ? 'Bazal Metabolizma' : 'Basal Metabolic Rate'}
            </div>
          </div>
          <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/70 p-3">
            <div className="text-[11px] font-bold text-neutral-500">TDEE</div>
            <div className="text-lg font-extrabold text-neutral-900 dark:text-white mt-0.5">
              {nutritionGoals.tdee} <span className="text-xs font-semibold text-neutral-400">kcal</span>
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              {isTr ? 'Günlük Harcama' : 'Daily Expenditure'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
